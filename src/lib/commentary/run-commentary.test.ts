import { CommentaryRunStatus, Prisma } from "@prisma/client";
import { Output } from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { commentaryLineListSchema, type CommentaryLine } from "./line-schema";
import { QUIET_WEEK_SENTENCE } from "./quiet-week";
import type { CommentaryWeekViewRow } from "./week-view";

type StoredRun = {
  id: string;
  leagueId: string;
  nflSeasonYear: number;
  weekNumber: number;
  status: CommentaryRunStatus;
  stopReason: string | null;
  spendUsd: Prisma.Decimal;
  sentences: string[];
};

const mocks = vi.hoisted(() => ({
  generateText: vi.fn(),
  ensureLeaguePersons: vi.fn(),
  loadCommentaryWeekView: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  leagueFindUnique: vi.fn(),
}));

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return {
    ...actual,
    generateText: (...args: unknown[]) => mocks.generateText(...args),
  };
});

vi.mock("./ensure-league-persons", () => ({
  ensureLeaguePersons: (...args: unknown[]) => mocks.ensureLeaguePersons(...args),
}));

vi.mock("./week-view", () => ({
  loadCommentaryWeekView: (...args: unknown[]) => mocks.loadCommentaryWeekView(...args),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    commentaryRun: {
      findUnique: (...args: unknown[]) => mocks.findUnique(...args),
      create: (...args: unknown[]) => mocks.create(...args),
      update: (...args: unknown[]) => mocks.update(...args),
    },
    league: {
      findUnique: (...args: unknown[]) => mocks.leagueFindUnique(...args),
    },
  },
}));

import { runCommentary } from "./run-commentary";

const LEAGUE_ID = "league-1";
const YEAR = 2026;
const WEEK = 4;

const view: CommentaryWeekViewRow[] = [
  {
    personId: "person-1",
    userDisplayName: "Alice",
    year: YEAR,
    week: WEEK,
    outcome: "WIN",
    points: 2,
    teamAbbreviation: "BUF",
  },
  {
    personId: "person-2",
    userDisplayName: "Bob",
    year: YEAR,
    week: WEEK,
    outcome: "LOSS",
    points: 0,
    teamAbbreviation: "NYJ",
  },
  {
    personId: "person-3",
    userDisplayName: "Cara",
    year: YEAR,
    week: WEEK,
    outcome: "TIE",
    points: 0,
    teamAbbreviation: "PHI",
  },
];

const CALLABLE_ENV = {
  COMMENTARY_MODEL_ID: "test/model",
  AI_GATEWAY_API_KEY: "test-key",
  COMMENTARY_INPUT_USD_PER_MILLION: "1",
  COMMENTARY_OUTPUT_USD_PER_MILLION: "2",
};

function line(person: CommentaryWeekViewRow, sentence: string): CommentaryLine {
  return {
    sentence,
    personId: person.personId,
    year: person.year,
    week: person.week,
    outcome: person.outcome,
    points: person.points,
    team: person.teamAbbreviation,
  };
}

function modelResult(
  lines: CommentaryLine[],
  inputTokens: number,
  outputTokens = 0,
) {
  return {
    output: { lines },
    totalUsage: { inputTokens, outputTokens },
  };
}

describe("runCommentary", () => {
  let row: StoredRun | null;
  let ceilingUsd: Prisma.Decimal;

  beforeEach(() => {
    vi.clearAllMocks();
    ceilingUsd = new Prisma.Decimal(1);
    mocks.leagueFindUnique.mockImplementation(async () => ({
      commentaryWeeklyCeilingUsd: ceilingUsd,
    }));
    vi.stubEnv("COMMENTARY_MODEL_ID", CALLABLE_ENV.COMMENTARY_MODEL_ID);
    vi.stubEnv("AI_GATEWAY_API_KEY", CALLABLE_ENV.AI_GATEWAY_API_KEY);
    vi.stubEnv("COMMENTARY_INPUT_USD_PER_MILLION", CALLABLE_ENV.COMMENTARY_INPUT_USD_PER_MILLION);
    vi.stubEnv("COMMENTARY_OUTPUT_USD_PER_MILLION", CALLABLE_ENV.COMMENTARY_OUTPUT_USD_PER_MILLION);
    row = null;
    mocks.ensureLeaguePersons.mockResolvedValue(0);
    mocks.loadCommentaryWeekView.mockResolvedValue(view);
    mocks.findUnique.mockImplementation(async () => row);
    mocks.create.mockImplementation(async ({ data }: { data: Omit<StoredRun, "id"> }) => {
      if (row) {
        const error = new Error("Unique constraint");
        (error as { code?: string }).code = "P2002";
        throw error;
      }
      row = {
        id: "run-1",
        leagueId: data.leagueId,
        nflSeasonYear: data.nflSeasonYear,
        weekNumber: data.weekNumber,
        status: data.status,
        stopReason: data.stopReason ?? null,
        spendUsd: data.spendUsd ?? new Prisma.Decimal(0),
        sentences: data.sentences ?? [],
      };
      return row;
    });
    mocks.update.mockImplementation(async ({ data }: { data: Partial<StoredRun> }) => {
      row = { ...row!, ...data };
      return row;
    });
  });

  it("stores three matches from one call when spend stays under $1", async () => {
    const sentences = [
      "Alice took Buffalo for two.",
      "Bob lost with the Jets.",
      "Cara tied with Philadelphia.",
    ];
    const promptView: CommentaryWeekViewRow[] = [
      ...view,
      {
        personId: "person-4",
        userDisplayName: "Dee",
        year: YEAR,
        week: WEEK,
        outcome: "WIN",
        points: 1,
        teamAbbreviation: "DAL",
      },
    ];
    mocks.loadCommentaryWeekView
      .mockResolvedValueOnce(promptView)
      .mockResolvedValueOnce(view);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [
          line(view[0], sentences[0]),
          line(view[1], sentences[1]),
          line(view[2], sentences[2]),
          line(promptView[3], "Dee took Dallas."),
        ],
        1_000,
      ),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledOnce();
    const output = mocks.generateText.mock.calls[0][0].output;
    expect(await output.responseFormat).toEqual(
      await Output.object({ schema: commentaryLineListSchema }).responseFormat,
    );
    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({ model: "test/model" }),
    );
    expect(result.sentences).not.toContain("Dee took Dallas.");
    expect(row?.sentences).not.toContain("Dee took Dallas.");
    const call = mocks.generateText.mock.calls[0][0];
    const prompt = call.prompt as string;
    expect(prompt).toContain(JSON.stringify(promptView));
    expect(prompt).toContain("Copy those cells");
    expect(prompt).toContain("Copy teamAbbreviation into team.");
    expect(prompt).toContain("Use only these rows.");
    expect(prompt).toContain("casual, conversational voice");
    expect(prompt).toContain("less formal than a news recap");
    expect(prompt).toContain("that row's userDisplayName exactly as written");
    expect(prompt).toContain("no added name");
    expect(prompt).not.toMatch(/this week only/i);
    expect(prompt).toContain("Alice");
    expect(prompt).not.toContain("email");
    expect(call).not.toHaveProperty("tools");
    expect(result.sentences).toEqual(sentences);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.sentences).toEqual(sentences);
    expect(row?.spendUsd.equals("0.001")).toBe(true);
    expect(mocks.ensureLeaguePersons.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.create.mock.invocationCallOrder[0],
    );
    expect(mocks.loadCommentaryWeekView).toHaveBeenCalledTimes(2);
  });

  it("names the digest season and asks for a past-year range or year-to-date fact first", async () => {
    const earlier: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: 2022,
      week: 1,
      outcome: "WIN",
      points: 1,
      teamAbbreviation: "KC",
    };
    const rows = [view[0], earlier];
    mocks.loadCommentaryWeekView.mockResolvedValue(rows);
    mocks.generateText.mockResolvedValueOnce(
      modelResult([line(view[0], "Alice is 3-1 through week 4 of 2026.")], 1_000_000),
    );

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain(`The digest season is ${YEAR}, week ${WEEK}.`);
    expect(prompt).toContain(
      `a year-to-date record, stat, or fact for ${YEAR} through week ${WEEK}`,
    );
    const pastYearAt = prompt.indexOf("a past year");
    const yearToDateAt = prompt.indexOf("year-to-date");
    const singleWeekAt = prompt.indexOf("one person's single week compared with previous years");
    const loneWeekAt = prompt.indexOf("Do not write a lone week");
    expect(pastYearAt).toBeGreaterThanOrEqual(0);
    expect(yearToDateAt).toBeGreaterThanOrEqual(0);
    expect(singleWeekAt).toBeGreaterThan(pastYearAt);
    expect(singleWeekAt).toBeGreaterThan(yearToDateAt);
    expect(loneWeekAt).toBeGreaterThan(singleWeekAt);
    expect(prompt).toContain("only one week and has no such comparison");
    expect(prompt).toContain("A range is more than one week and may be that whole past season.");
    expect(prompt).toContain(
      "A range or year-to-date line still copies personId, year, week, outcome, points, and team from one row inside the span.",
    );
    expect(prompt).toContain("Copy those cells");
    expect(prompt).toContain("Copy teamAbbreviation into team.");
    expect(prompt).toContain("Use only these rows.");
    expect(prompt).toContain("casual, conversational voice");
    expect(prompt).toContain(JSON.stringify(rows));
    expect(prompt).not.toContain("email");
  });

  it("stores a past-year range, a single-week comparison, and a lone week unchanged", async () => {
    const pastYear: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: 2022,
      week: 3,
      outcome: "WIN",
      points: 1,
      teamAbbreviation: "KC",
    };
    const digestWeek = view[0];
    const rows = [digestWeek, pastYear];
    const loneWeek = "Alice took Buffalo in week 4 of 2026.";
    const comparison = "Alice's week 4 win in 2026 matches her week 4 win in 2022.";
    const range = "Alice won four of the first six weeks in 2022.";
    mocks.loadCommentaryWeekView.mockResolvedValue(rows);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [line(digestWeek, loneWeek), line(digestWeek, comparison), line(pastYear, range)],
        1_000,
      ),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([loneWeek, comparison, range]);
    expect(row?.sentences).toEqual([loneWeek, comparison, range]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
  });

  it("prompts and stores a row that is not the digest week", async () => {
    const history: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: 2024,
      week: 7,
      outcome: "LOSS",
      points: 0,
      teamAbbreviation: null,
    };
    const sentence = "Alice's 2024 loss is on the book.";
    mocks.loadCommentaryWeekView.mockResolvedValue([history]);
    mocks.generateText.mockResolvedValueOnce(modelResult([line(history, sentence)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain(JSON.stringify(history));
    expect(result.sentences).toEqual([sentence]);
    expect(row?.sentences).toEqual([sentence]);
  });

  it("completes on a gapped view and stores only the sentence that names years on it", async () => {
    const y2022: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: 2022,
      week: 1,
      outcome: "WIN",
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2024: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: 2024,
      week: 2,
      outcome: "LOSS",
      points: 0,
      teamAbbreviation: null,
    };
    const gapped = [view[0], y2022, y2024];
    const kept = "Alice's 2022 win showed up again in 2024.";
    const dropped = [
      "Alice's 2022 win showed up again in 2023.",
      "This is league history from 2022.",
      "An all-time mark in 2022.",
    ];
    mocks.loadCommentaryWeekView.mockResolvedValue(gapped);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [line(y2022, kept), ...dropped.map((sentence) => line(y2022, sentence))],
        1_000_000,
      ),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain(JSON.stringify(gapped));
    expect(prompt).not.toContain('"year":2023');
    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result.sentences).toEqual([kept]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.sentences).toEqual([kept]);
    for (const sentence of dropped) {
      expect(row?.sentences).not.toContain(sentence);
    }
  });

  it("calls again when the first list matches nothing and spend is under $1", async () => {
    const sentences = [
      "Alice took Buffalo for two.",
      "Bob lost with the Jets.",
      "Cara tied with Philadelphia.",
    ];
    mocks.generateText
      .mockResolvedValueOnce(modelResult([{ ...line(view[0], "Not this week."), points: 9 }], 1_000))
      .mockResolvedValueOnce(
        modelResult(
          [line(view[0], sentences[0]), line(view[1], sentences[1]), line(view[2], sentences[2])],
          1_000,
        ),
      );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(result.sentences).toEqual(sentences);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.spendUsd.lessThan(1)).toBe(true);
  });

  it("keeps the sentence from the call that crosses $1 and does not call again", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText.mockResolvedValueOnce(
      modelResult([line(view[0], sentence)], 1_000_000, 0),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result.sentences).toEqual([sentence]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.spendUsd.greaterThanOrEqualTo(1)).toBe(true);
  });

  it("keeps a stored sentence when a later call throws and skips the quiet line", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000))
      .mockRejectedValueOnce(new Error("gateway down"));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(result.sentences).toEqual([]);
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.stopReason).toBe("gateway down");
    expect(row?.sentences).toEqual([sentence]);
    expect(row?.sentences).not.toContain(QUIET_WEEK_SENTENCE);
  });

  it.each([
    ["COMMENTARY_MODEL_ID", "missing COMMENTARY_MODEL_ID"],
    ["AI_GATEWAY_API_KEY", "missing AI_GATEWAY_API_KEY"],
    ["COMMENTARY_INPUT_USD_PER_MILLION", "missing or non-numeric COMMENTARY_INPUT_USD_PER_MILLION"],
  ] as const)("stores a stop and does not call when %s is missing", async (key, stopReason) => {
    vi.stubEnv(key, "");

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.leagueFindUnique).not.toHaveBeenCalled();
    expect(result.sentences).toEqual([]);
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.stopReason).toBe(stopReason);
    expect(row?.spendUsd.equals(0)).toBe(true);
  });

  it("does not call when a run already exists, and an unfinished run becomes a stop", async () => {
    row = {
      id: "run-1",
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      status: CommentaryRunStatus.COMPLETED,
      stopReason: null,
      spendUsd: new Prisma.Decimal("0.2"),
      sentences: ["Alice took Buffalo for two."],
    };

    const completed = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });
    expect(completed.sentences).toEqual(["Alice took Buffalo for two."]);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();

    row = {
      ...row,
      status: CommentaryRunStatus.STARTED,
      sentences: ["Bob lost with the Jets."],
    };
    const unfinished = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });
    expect(unfinished.sentences).toEqual([]);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.leagueFindUnique).not.toHaveBeenCalled();
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.stopReason).toBe("unfinished run");
    expect(row?.sentences).toEqual(["Bob lost with the Jets."]);
  });

  it("keeps the sentence from the call that crosses a ceiling below $1 and does not call again", async () => {
    ceilingUsd = new Prisma.Decimal("0.001");
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText.mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.leagueFindUnique).toHaveBeenCalledWith({
      where: { id: LEAGUE_ID },
      select: { commentaryWeeklyCeilingUsd: true },
    });
    expect(mocks.findUnique.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.leagueFindUnique.mock.invocationCallOrder[0],
    );
    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result.sentences).toEqual([sentence]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.sentences).toEqual([sentence]);
    expect(row?.spendUsd.greaterThanOrEqualTo("0.001")).toBe(true);
  });

  it("stores the quiet sentence and does not call when the ceiling is 0", async () => {
    ceilingUsd = new Prisma.Decimal(0);

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.leagueFindUnique).toHaveBeenCalled();
    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.spendUsd.equals(0)).toBe(true);
  });

  it("calls again after spend passes $1 when the league ceiling is 2.5", async () => {
    ceilingUsd = new Prisma.Decimal("2.5");
    const sentences = [
      "Alice took Buffalo for two.",
      "Bob lost with the Jets.",
      "Cara tied with Philadelphia.",
    ];
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], sentences[0])], 1_000_000))
      .mockResolvedValueOnce(
        modelResult([line(view[1], sentences[1]), line(view[2], sentences[2])], 1_000),
      );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(result.sentences).toEqual(sentences);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.spendUsd.greaterThan(1)).toBe(true);
    expect(row?.spendUsd.lessThan("2.5")).toBe(true);
  });

  it("does not rewrite a stored run when the ceiling changes", async () => {
    ceilingUsd = new Prisma.Decimal(0);
    row = {
      id: "run-1",
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      status: CommentaryRunStatus.COMPLETED,
      stopReason: null,
      spendUsd: new Prisma.Decimal("0.2"),
      sentences: ["Alice took Buffalo for two."],
    };

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual(["Alice took Buffalo for two."]);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.leagueFindUnique).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(row.sentences).toEqual(["Alice took Buffalo for two."]);
    expect(row.spendUsd.equals("0.2")).toBe(true);
    expect(row.status).toBe(CommentaryRunStatus.COMPLETED);
  });

  it("stores the quiet sentence only on a normal finish with zero confirms", async () => {
    mocks.generateText.mockResolvedValueOnce(
      modelResult([{ ...line(view[0], "The model wrote this."), points: 9 }], 1_000_000),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(mocks.generateText.mock.calls[0][0].prompt).not.toContain(QUIET_WEEK_SENTENCE);
  });

  it("stores a stop and does not call when a price is non-numeric", async () => {
    vi.stubEnv("COMMENTARY_OUTPUT_USD_PER_MILLION", "abc");

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(result.sentences).toEqual([]);
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.stopReason).toBe("missing or non-numeric COMMENTARY_OUTPUT_USD_PER_MILLION");
  });

  it("stops once when matching lines have no token usage and keeps them off the digest", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText.mockResolvedValueOnce({
      output: { lines: [line(view[0], sentence)] },
    });

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result.sentences).toEqual([]);
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.sentences).toEqual([sentence]);
    expect(row?.stopReason).toBe("model call reported no token spend");
  });

  it("stores a formal last-name sentence unchanged", async () => {
    const sentence =
      "Kyle Wilson secured a victory with the Buffalo Bills, earning two points.";
    const person: CommentaryWeekViewRow = {
      ...view[0],
      userDisplayName: "Kyle",
    };
    mocks.loadCommentaryWeekView.mockResolvedValue([person]);
    mocks.generateText.mockResolvedValueOnce(modelResult([line(person, sentence)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([sentence]);
    expect(row?.sentences).toEqual([sentence]);
    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain('"userDisplayName":"Kyle"');
    expect(prompt).not.toContain("Wilson");
  });

  it("does not call when a concurrent create loses the unique key", async () => {
    mocks.create.mockRejectedValueOnce(Object.assign(new Error("Unique constraint"), { code: "P2002" }));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([]);
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
