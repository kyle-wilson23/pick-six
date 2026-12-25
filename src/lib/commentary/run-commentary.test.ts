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
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  leagueFindUnique: vi.fn(),
  logEvent: vi.fn(),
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
      findMany: (...args: unknown[]) => mocks.findMany(...args),
      create: (...args: unknown[]) => mocks.create(...args),
      update: (...args: unknown[]) => mocks.update(...args),
    },
    league: {
      findUnique: (...args: unknown[]) => mocks.leagueFindUnique(...args),
    },
  },
}));

vi.mock("@/lib/logging/log-event", () => ({
  logEvent: (...args: unknown[]) => mocks.logEvent(...args),
}));

import {
  replaceCompletedCommentary,
  runCommentary,
  runCommentaryComparisonPass,
} from "./run-commentary";

const LEAGUE_ID = "league-1";
const YEAR = 2026;
const PAST_YEAR = 2024;
const WEEK = 4;

const view: CommentaryWeekViewRow[] = [
  {
    personId: "person-1",
    userDisplayName: "Alice",
    year: PAST_YEAR,
    week: WEEK,
    outcome: "WIN",
    points: 2,
    teamAbbreviation: "BUF",
  },
  {
    personId: "person-2",
    userDisplayName: "Bob",
    year: PAST_YEAR,
    week: WEEK,
    outcome: "LOSS",
    points: 0,
    teamAbbreviation: "NYJ",
  },
  {
    personId: "person-3",
    userDisplayName: "Cara",
    year: PAST_YEAR,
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
    count: null,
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
    vi.stubEnv("COMMENTARY_REASONING_EFFORT", "");
    row = null;
    mocks.ensureLeaguePersons.mockResolvedValue(0);
    mocks.findMany.mockResolvedValue([]);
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
    const dee: CommentaryWeekViewRow = {
      personId: "person-4",
      userDisplayName: "Dee",
      year: PAST_YEAR,
      week: WEEK,
      outcome: "WIN",
      points: 1,
      teamAbbreviation: "DAL",
    };
    const digestYearRow: CommentaryWeekViewRow = {
      personId: "person-troy",
      userDisplayName: "Troy Wefers",
      year: YEAR,
      week: 6,
      outcome: "WIN",
      points: 2,
      teamAbbreviation: "ARI",
    };
    const digestYearSentence = "Troy Wefers scored 2 points on ARI in week 6 of 2026.";
    const promptRows = [...view, dee];
    mocks.loadCommentaryWeekView
      .mockResolvedValueOnce([...promptRows, digestYearRow])
      .mockResolvedValueOnce([...view, digestYearRow]);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [
          line(view[0], sentences[0]),
          line(view[1], sentences[1]),
          line(view[2], sentences[2]),
          line(dee, "Dee took Dallas."),
          line(digestYearRow, digestYearSentence),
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
    expect(result.sentences).not.toContain(digestYearSentence);
    expect(row?.sentences).not.toContain(digestYearSentence);
    const call = mocks.generateText.mock.calls[0][0];
    expect(call.providerOptions).toBeUndefined();
    const prompt = call.prompt as string;
    expect(prompt).toContain(JSON.stringify(promptRows));
    expect(prompt).not.toContain('"year":2026');
    expect(prompt).toContain("Copy those cells");
    expect(prompt).toContain("Use only these rows.");
    expect(prompt).toContain("Set count to null unless the sentence states a count.");
    expect(prompt).toContain("attach a claim to the line");
    expect(prompt).toContain("Share one filter across every year in a claim");
    expect(prompt).toContain(
      "A claim that names 2026 needs weekTo set, no later than 4, and counts 2026 only through weekTo.",
    );
    expect(prompt).toContain(
      "Through week 4, 2026 has six 2-point wins. 2025 had three in the same weeks.",
    );
    expect(prompt).toContain("The current season is 2026.");
    expect(prompt).toContain("The digest week is 4.");
    expect(prompt).toContain(
      [
        "First, write this before any other line when these rows include 2026: a year-to-date line is a span of more than one year that ends in 2026 through week 4 and names an earlier year in these rows. Do not stop that span at an earlier year.",
        "Second, write this next when an earlier year in these rows has week 4: a record or other interesting fact about that week in one or more earlier years. One past season is enough.",
        "Write those in that order only when the rows support them. After them, a past-season streak, a season high or low that is not that year-to-date line, or a fact about a different week may still be written.",
      ].join("\n\n"),
    );
    expect(prompt).toContain("A sentence that is only 2026 is not a line.");
    expect(prompt).not.toContain("Do not write about 2026.");
    expect(prompt).toContain(
      "a year-to-date span of more than one year that ends in the digest year through the digest week",
    );
    expect(prompt).not.toContain("Prefer the digest week in earlier years.");
    expect(prompt).not.toContain("this season only as the latest point");
    expect(prompt).toContain(
      "Troy Wefers won 16 weeks in a row to open 2024, weeks 1 through 16. Week 1 was a 2-point win on NE. He finished with 18 points, the highest total in 2021–2026.",
    );
    expect(prompt).toContain(
      "In 2022 week 10, four players scored 2 points on WAS. That is the only week in 2021–2026 with four 2-point results.",
    );
    expect(prompt).toContain(
      "Webster Steele picked TB in the same week in 2022, 2023, and 2026, and won each time.",
    );
    expect(prompt).toContain(
      "In the same week, Webster Steele scored 2 points on TB in 2022, 2023, and 2026.",
    );
    expect(prompt).not.toContain(
      "Through week 11 of 2026 the league already has six 2-point results. 2025 had none in 18 weeks.",
    );
    expect(prompt).toContain(
      "These samples are voice only. The names in them are not rows. Sample order is not the line order.",
    );
    expect(prompt).toContain("Webster Steele won in 2024 week 13 on TB for 1 point.");
    expect(prompt).toContain("Members make picks. They do not play for a team.");
    expect(prompt).toContain('Do not write "playing for," "played for," or "plays for."');
    expect(prompt).toContain(
      'Name the team with "with," "using," "by selecting," "picked," or "on."',
    );
    expect(prompt).toContain("X won in YEAR week N on TEAM for P points");
    expect(prompt).not.toContain("playing for TEAM");
    expect(prompt).toContain('Write "1 point" or "2 points."');
    expect(prompt).toContain(
      "1 point is the ordinary correct pick. A line whose news is a 1-point win in one week is not a fact, whether it is written as 1 point, 1 points, 1-point, 1-points, one point, one points, one-point, or one-points, whether the verb is scored, went, or another word, whether the teams match or vary, and it does not fill the second line. Do not call that week notable. A streak, a season high or low, several people scoring 2 on the same team, the same person and week across years, and a week of misses still count.",
    );
    expect(prompt).toContain(
      'Rejected: "In 2021 week 14, players like Gordo, Alex, Ben, Kevin, Kyle, and Jordan scored 1 point with various teams, marking a notable week in that year."',
    );
    expect(prompt).toContain(
      'Rejected: "In 2021 week 14, Gordo and Alex scored 1 point on LAC, marking a notable week in that year."',
    );
    expect(prompt).toContain(
      'Rejected: "In 2021 week 16, Gordo went 1 point with the team KC, marking a notable week in that year."',
    );
    expect(prompt).toContain(
      'Rejected: "Colin scored a 2-point win on CLE in week 8 of 2024."',
    );
    expect(prompt).toContain("different shapes");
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
      nflSeasonYear: 2019,
      weekNumber: 11,
    });

    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain(JSON.stringify(history));
    expect(prompt).toContain("The current season is 2019.");
    expect(prompt).toContain("The digest week is 11.");
    expect(prompt).toContain(
      [
        "First, write this before any other line when these rows include 2019: a year-to-date line is a span of more than one year that ends in 2019 through week 11 and names an earlier year in these rows. Do not stop that span at an earlier year.",
        "Second, write this next when an earlier year in these rows has week 11: a record or other interesting fact about that week in one or more earlier years. One past season is enough.",
        "Write those in that order only when the rows support them. After them, a past-season streak, a season high or low that is not that year-to-date line, or a fact about a different week may still be written.",
      ].join("\n\n"),
    );
    expect(prompt).toContain("A sentence that is only 2019 is not a line.");
    expect(prompt).not.toContain("this season only as the latest point");
    expect(result.sentences).toEqual([sentence]);
    expect(row?.sentences).toEqual([sentence]);
  });

  it("shows the current season through the digest week and stores a span that ends there", async () => {
    const throughWeek: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: YEAR,
      week: WEEK,
      outcome: "WIN",
      points: 2,
      teamAbbreviation: "BUF",
    };
    const afterWeek: CommentaryWeekViewRow = {
      personId: "person-1",
      userDisplayName: "Alice",
      year: YEAR,
      week: WEEK + 1,
      outcome: "WIN",
      points: 2,
      teamAbbreviation: "NE",
    };
    const ytd = "Through week 4, 2026 sits beside 2024.";
    const span = "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF.";
    const onlyCurrent = "Alice scored 2 points on BUF in week 4 of 2026.";
    const laterSpan = "Across 2024 and 2026, Alice scored 2 points in week 5 on NE.";
    mocks.loadCommentaryWeekView.mockResolvedValue([...view, throughWeek, afterWeek]);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [
          line(view[0], ytd),
          line(throughWeek, span),
          line(throughWeek, onlyCurrent),
          line(afterWeek, laterSpan),
        ],
        1_000_000,
      ),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    const prompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(prompt).toContain(JSON.stringify(throughWeek));
    expect(prompt).not.toContain(JSON.stringify(afterWeek));
    expect(prompt).toContain(
      "First, write this before any other line when these rows include 2026: a year-to-date line is a span of more than one year that ends in 2026 through week 4 and names an earlier year in these rows. Do not stop that span at an earlier year.",
    );
    expect(result.sentences).toEqual([ytd, span]);
    expect(row?.sentences).toEqual([ytd, span]);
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

  it("names earlier kept sentences as already said and names a dropped template on the next call", async () => {
    const alreadySaid = "Bob lost every week of 2025.";
    const template = "Kyle Wilson won in 2026 week 6 playing for NE with 1 points.";
    const streak =
      "Alice won 4 weeks in a row to open 2024, weeks 1 through 4. Week 4 was a 2-point win on BUF.";
    const later = "Bob's 2024 loss on NYJ is a real pick with no points.";
    mocks.findMany.mockResolvedValue([
      { sentences: [QUIET_WEEK_SENTENCE, alreadySaid] },
      { sentences: [alreadySaid] },
    ]);
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], streak), line(view[0], template)], 1_000))
      .mockResolvedValueOnce(modelResult([line(view[1], later)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        leagueId: LEAGUE_ID,
        id: { not: "run-1" },
        status: CommentaryRunStatus.COMPLETED,
      },
      orderBy: [{ nflSeasonYear: "asc" }, { weekNumber: "asc" }],
      select: { sentences: true },
    });
    const firstPrompt = mocks.generateText.mock.calls[0][0].prompt as string;
    const secondPrompt = mocks.generateText.mock.calls[1][0].prompt as string;
    const alreadySaidBlock = firstPrompt.slice(
      firstPrompt.indexOf("Already said for this league:"),
      firstPrompt.indexOf("Kept this run:"),
    );
    expect(alreadySaidBlock.split(alreadySaid).length - 1).toBe(1);
    expect(firstPrompt).toContain(JSON.stringify(view));
    expect(firstPrompt).toContain("Already said for this league:");
    expect(firstPrompt).toContain(alreadySaid);
    expect(firstPrompt).not.toContain(QUIET_WEEK_SENTENCE);
    expect(firstPrompt).not.toContain(template);
    expect(firstPrompt).toContain("Kept this run:\nnone.");
    expect(secondPrompt).toContain("Dropped this run:\n- " + template);
    expect(secondPrompt).toContain("Kept this run:\n- " + streak);
    expect(secondPrompt).toContain(alreadySaid);
    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(result.sentences).toEqual([streak, later]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.sentences).toEqual([streak, later]);
  });

  it("stores a rewritten pick phrase without listing the original as dropped", async () => {
    const rows = [{ ...view[0], year: 2022 }, ...view];
    mocks.loadCommentaryWeekView.mockResolvedValue(rows);
    const original = "Alice scored 2 points playing for BUF in 2022 and 2024.";
    const rewritten = "Alice scored 2 points with BUF in 2022 and 2024.";
    const next = "Bob lost every week of 2024.";
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], original)], 1_000))
      .mockResolvedValueOnce(modelResult([line(view[1], next)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    const secondPrompt = mocks.generateText.mock.calls[1][0].prompt as string;
    expect(secondPrompt).toContain("Kept this run:\n- " + rewritten);
    expect(secondPrompt).not.toContain(original);
    expect(result.sentences).toEqual([rewritten, next]);
  });

  it("does not store a with rewrite of an already said playing-for sentence", async () => {
    mocks.loadCommentaryWeekView.mockResolvedValue([{ ...view[0], year: 2022 }, ...view]);
    const original = "Alice scored 2 points playing for BUF in 2022 and 2024.";
    mocks.findMany.mockResolvedValue([{ sentences: [original] }]);
    mocks.generateText.mockResolvedValueOnce(modelResult([line(view[0], original)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(result.sentences).not.toContain("Alice scored 2 points with BUF in 2022 and 2024.");
  });

  it("lists a recovered sentence under kept and not under dropped on the third call", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText
      .mockResolvedValueOnce(modelResult([{ ...line(view[0], sentence), points: 9 }], 1_000))
      .mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000))
      .mockResolvedValueOnce(modelResult([line(view[1], "Bob lost with the Jets.")], 1_000_000));

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(3);
    const thirdPrompt = mocks.generateText.mock.calls[2][0].prompt as string;
    const keptBlock = thirdPrompt.slice(
      thirdPrompt.indexOf("Kept this run:"),
      thirdPrompt.indexOf("Dropped this run:"),
    );
    const droppedBlock = thirdPrompt.slice(
      thirdPrompt.indexOf("Dropped this run:"),
      thirdPrompt.indexOf("Rows:"),
    );
    expect(keptBlock).toContain(sentence);
    expect(droppedBlock).not.toContain(sentence);
  });

  it("drops a reworded repeat in one call and across passes, then keeps up to three distinct lines", async () => {
    const jack: CommentaryWeekViewRow = {
      personId: "person-jack",
      userDisplayName: "Jack",
      year: PAST_YEAR,
      week: 3,
      outcome: "WIN",
      points: 2,
      teamAbbreviation: "WAS",
    };
    const jackEarlier: CommentaryWeekViewRow = {
      ...jack,
      year: 2022,
      week: 10,
    };
    mocks.loadCommentaryWeekView.mockResolvedValue([
      jack,
      jackEarlier,
      ...view,
    ]);
    const first =
      "Jack scored a 2-point win on WAS in 2024 week 3, and he also got 2 points on WAS in 2022 week 10.";
    const reworded =
      "In 2022 week 10, Jack got 2 points on WAS, the same as in week 3 of 2024.";
    const restated =
      "Jack took WAS for 2 points in 2024, week 3, and again in 2022, week 10.";
    const alice = "Alice took Buffalo for two.";
    const bob = "Bob lost with the Jets.";
    mocks.generateText
      .mockResolvedValueOnce(
        modelResult([line(jack, first), line(jackEarlier, reworded)], 1_000),
      )
      .mockResolvedValueOnce(
        modelResult([line(jack, restated), line(view[0], alice)], 1_000),
      )
      .mockResolvedValueOnce(modelResult([line(view[1], bob)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(3);
    const prompts = mocks.generateText.mock.calls.map(
      (call) => call[0].prompt as string,
    );
    expect(prompts[0]).toContain("Each line is a different fact.");
    expect(prompts[0].indexOf("Each line is a different fact.")).toBeLessThan(
      prompts[0].indexOf("Already said for this league:"),
    );
    expect(prompts[1]).toContain("Kept this run:\n- " + first);
    expect(prompts[1]).toContain("Dropped this run:\n- " + reworded);
    const thirdDropped = prompts[2].slice(
      prompts[2].indexOf("Dropped this run:"),
      prompts[2].indexOf("Rows:"),
    );
    expect(thirdDropped).toContain(reworded);
    expect(thirdDropped).toContain(restated);
    expect(thirdDropped).not.toContain(alice);
    expect(result.sentences).toEqual([first, alice, bob]);
    expect(row?.sentences).toEqual([first, alice, bob]);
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
    expect(mocks.logEvent).toHaveBeenCalledTimes(2);
    expect(result.sentences).toEqual([]);
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.stopReason).toBe("gateway down");
    expect(row?.sentences).toEqual([sentence]);
    expect(row?.sentences).not.toContain(QUIET_WEEK_SENTENCE);
  });

  it("stores carried spend plus this pass when a carried run stops", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000))
      .mockRejectedValueOnce(new Error("gateway down"));

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      carriedSpendUsd: new Prisma.Decimal("0.2"),
    });

    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.spendUsd.equals("0.201")).toBe(true);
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

  it("stores carried spend when config is missing", async () => {
    vi.stubEnv("COMMENTARY_MODEL_ID", "");

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      carriedSpendUsd: new Prisma.Decimal("0.2"),
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(row?.status).toBe(CommentaryRunStatus.STOPPED);
    expect(row?.spendUsd.equals("0.2")).toBe(true);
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
    expect(row?.stopReason).toBe("quiet: ceiling reached after 0 passes, $0");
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
    const current: CommentaryWeekViewRow = {
      personId: "person-troy",
      userDisplayName: "Troy Wefers",
      year: YEAR,
      week: 6,
      outcome: "WIN",
      points: 2,
      teamAbbreviation: "ARI",
    };
    const currentSentence = "Troy Wefers scored 2 points on ARI in week 6 of 2026.";
    mocks.loadCommentaryWeekView.mockResolvedValue([...view, current]);
    mocks.generateText.mockResolvedValueOnce(
      modelResult(
        [{ ...line(view[0], "The model wrote this."), points: 9 }, line(current, currentSentence)],
        1_000_000,
      ),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.sentences).not.toContain(currentSentence);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(mocks.generateText.mock.calls[0][0].prompt).not.toContain(QUIET_WEEK_SENTENCE);
    expect(mocks.generateText.mock.calls[0][0].prompt).not.toContain('"year":2026');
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

  it("replaces a completed row only after the pass finishes and spends from zero", async () => {
    const current = "Already on this week.";
    const alreadySaid = "Bob lost every week of 2025.";
    const sentences = [
      "Alice took Buffalo for two.",
      "Bob lost with the Jets.",
      "Cara tied with Philadelphia.",
    ];
    row = heldRun([current]);
    mocks.findMany.mockResolvedValue([{ sentences: [alreadySaid] }]);
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], sentences[0])], 1_000))
      .mockResolvedValueOnce(
        modelResult([line(view[1], sentences[1]), line(view[2], sentences[2])], 1_000),
      );

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.ensureLeaguePersons).toHaveBeenCalledWith(LEAGUE_ID);
    expect(mocks.ensureLeaguePersons.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.generateText.mock.invocationCallOrder[0],
    );
    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        leagueId: LEAGUE_ID,
        id: { not: "run-kept" },
        status: CommentaryRunStatus.COMPLETED,
      },
      orderBy: [{ nflSeasonYear: "asc" }, { weekNumber: "asc" }],
      select: { sentences: true },
    });
    const firstPrompt = mocks.generateText.mock.calls[0][0].prompt as string;
    expect(firstPrompt).toContain(alreadySaid);
    expect(firstPrompt).not.toContain(current);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: "run-kept" },
      data: {
        status: CommentaryRunStatus.COMPLETED,
        stopReason: null,
        spendUsd: row?.spendUsd,
        sentences,
      },
    });
    expect(result).toEqual({ stored: true, sentences, stopReason: null });
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.sentences).toEqual(sentences);
    expect(row?.spendUsd.equals("0.202")).toBe(true);
  });

  it("keeps completed sentences when a replace pass confirms nothing", async () => {
    row = heldRun(["Already on this week."]);
    mocks.generateText.mockResolvedValueOnce(
      modelResult([{ ...line(view[0], "The model wrote this."), points: 9 }], 1_000_000),
    );

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(mocks.update).toHaveBeenCalledOnce();
    expect(result).toEqual({
      stored: true,
      sentences: ["Already on this week."],
      stopReason: null,
    });
    expect(row?.sentences).toEqual(["Already on this week."]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.spendUsd.equals("1.2")).toBe(true);
  });

  it("keeps completed sentences when a replace ceiling is 0", async () => {
    ceilingUsd = new Prisma.Decimal(0);
    row = heldRun(["Already on this week."]);

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(result).toEqual({
      stored: true,
      sentences: ["Already on this week."],
      stopReason: null,
    });
    expect(row?.sentences).toEqual(["Already on this week."]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.spendUsd.equals("0.2")).toBe(true);
  });

  it("adds pass spend and leaves a completed row when the replacement pass stops", async () => {
    row = heldRun(["Already on this week."]);
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], "Alice took Buffalo for two.")], 1_000))
      .mockRejectedValueOnce(new Error("gateway down"));

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(result).toEqual({ stored: false, stopReason: "gateway down" });
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.sentences).toEqual(["Already on this week."]);
    expect(row?.spendUsd.equals("0.201")).toBe(true);
  });

  it("does not write a completed row when the league is missing", async () => {
    row = heldRun(["Already on this week."]);
    mocks.leagueFindUnique.mockResolvedValueOnce(null);

    await expect(
      replaceCompletedCommentary({
        leagueId: LEAGUE_ID,
        nflSeasonYear: YEAR,
        weekNumber: WEEK,
        runId: "run-kept",
      }),
    ).rejects.toThrow("league not found");
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(row?.sentences).toEqual(["Already on this week."]);
    expect(row?.spendUsd.equals("0.2")).toBe(true);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
  });

  it("does not write a completed row when the model is not configured", async () => {
    vi.stubEnv("COMMENTARY_MODEL_ID", "");
    row = heldRun(["Already on this week."]);

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(result).toEqual({ stored: false, stopReason: "missing COMMENTARY_MODEL_ID" });
    expect(mocks.generateText).not.toHaveBeenCalled();
    expect(mocks.leagueFindUnique).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.sentences).toEqual(["Already on this week."]);
    expect(row?.spendUsd.equals("0.2")).toBe(true);
  });

  it("still calls the model on replace when prior spend already meets the ceiling", async () => {
    const sentence = "Alice took Buffalo for two.";
    row = {
      ...heldRun(["Already on this week."]),
      spendUsd: new Prisma.Decimal(1),
    };
    mocks.generateText.mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000_000));

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result).toEqual({ stored: true, sentences: [sentence], stopReason: null });
    expect(row?.spendUsd.equals("2")).toBe(true);
  });
});

function heldRun(sentences: string[]): StoredRun {
  return {
    id: "run-kept",
    leagueId: LEAGUE_ID,
    nflSeasonYear: YEAR,
    weekNumber: WEEK,
    status: CommentaryRunStatus.COMPLETED,
    stopReason: null,
    spendUsd: new Prisma.Decimal("0.2"),
    sentences,
  };
}

describe("commentary pass stop and spend", () => {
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
    vi.stubEnv("COMMENTARY_REASONING_EFFORT", "");
    row = null;
    mocks.ensureLeaguePersons.mockResolvedValue(0);
    mocks.findMany.mockResolvedValue([]);
    mocks.loadCommentaryWeekView.mockResolvedValue(view);
    mocks.findUnique.mockImplementation(async () => row);
    mocks.create.mockImplementation(async ({ data }: { data: Omit<StoredRun, "id"> }) => {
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

  it("stores the empty-list quiet reason after three empty lists", async () => {
    mocks.generateText.mockResolvedValue(modelResult([], 1_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(3);
    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBe("quiet: model proposed nothing");
    expect(row?.sentences).toEqual([QUIET_WEEK_SENTENCE]);
  });

  it("stores the no-progress quiet reason after three rejected lists", async () => {
    mocks.generateText.mockResolvedValue(
      modelResult([{ ...line(view[0], "Not this week."), points: 9 }], 1_000),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(3);
    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBe("quiet: no line passed the checker after 3 passes, $0.003");
  });

  it("stores the ceiling quiet reason when spend reaches the ceiling with zero lines", async () => {
    mocks.generateText.mockResolvedValueOnce(
      modelResult([{ ...line(view[0], "Not this week."), points: 9 }], 1_000_000),
    );

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledOnce();
    expect(result.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBe("quiet: ceiling reached after 1 passes, $1");
  });

  it("uses the no-progress reason when the third empty call also reaches the ceiling", async () => {
    ceilingUsd = new Prisma.Decimal("0.003");
    mocks.generateText.mockResolvedValue(modelResult([], 1_000));

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(3);
    expect(row?.stopReason).toBe("quiet: model proposed nothing");
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
  });

  it("keeps a confirmed line and a null stop reason after progress then three stalls", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText
      .mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000))
      .mockResolvedValue(modelResult([{ ...line(view[0], "Not this week."), points: 9 }], 1_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledTimes(4);
    expect(result.sentences).toEqual([sentence]);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(row?.stopReason).toBeNull();
    expect(row?.sentences).toEqual([sentence]);
  });

  it("stores a new quiet reason when a quiet row is replaced with zero lines", async () => {
    row = {
      ...heldRun([QUIET_WEEK_SENTENCE]),
      stopReason: "quiet: model proposed nothing",
    };
    mocks.generateText.mockResolvedValue(
      modelResult([{ ...line(view[0], "Not this week."), points: 9 }], 1_000),
    );

    const result = await replaceCompletedCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      runId: "run-kept",
    });

    expect(result).toEqual({
      stored: true,
      sentences: [QUIET_WEEK_SENTENCE],
      stopReason: "quiet: no line passed the checker after 3 passes, $0.003",
    });
    expect(row?.sentences).toEqual([QUIET_WEEK_SENTENCE]);
    expect(row?.stopReason).toBe("quiet: no line passed the checker after 3 passes, $0.003");
    expect(row?.spendUsd.equals("0.203")).toBe(true);
  });

  it("adds carried spend on retry while the pass ceiling still starts at zero", async () => {
    const sentence = "Alice took Buffalo for two.";
    mocks.generateText.mockResolvedValueOnce(modelResult([line(view[0], sentence)], 1_000_000));

    const result = await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
      carriedSpendUsd: new Prisma.Decimal("2"),
    });

    expect(result.sentences).toEqual([sentence]);
    expect(row?.spendUsd.equals("3")).toBe(true);
    expect(row?.status).toBe(CommentaryRunStatus.COMPLETED);
    expect(mocks.generateText).toHaveBeenCalledOnce();
  });

  it("logs each model call with tokens, estimated cost, and line counts", async () => {
    mocks.generateText
      .mockResolvedValueOnce({
        ...modelResult([line(view[0], "Alice took Buffalo for two.")], 1_000, 2),
        providerMetadata: { gateway: { cost: 0.004 } },
      })
      .mockResolvedValue(modelResult([], 1_000));

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.logEvent).toHaveBeenCalledTimes(4);
    expect(mocks.logEvent).toHaveBeenNthCalledWith(1, {
      level: "info",
      domain: "commentary",
      leagueId: LEAGUE_ID,
      weekNumber: WEEK,
      action: "model_call",
      message: "commentary model call",
      context: {
        callIndex: 1,
        inputTokens: 1_000,
        outputTokens: 2,
        estimatedCostUsd: "0.001004",
        linesProposed: 1,
        linesKept: 1,
        linesDropped: 0,
        gatewayCost: 0.004,
      },
    });
  });

  it("passes OpenAI reasoning effort through provider options when it is set", async () => {
    vi.stubEnv("COMMENTARY_REASONING_EFFORT", "medium");
    mocks.generateText.mockResolvedValueOnce(
      modelResult([line(view[0], "Alice took Buffalo for two.")], 1_000),
    );

    await runCommentary({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(mocks.generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        providerOptions: { openai: { reasoningEffort: "medium" } },
      }),
    );
  });
});

describe("runCommentaryComparisonPass", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.leagueFindUnique.mockResolvedValue({
      commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
      commentaryDebug: true,
    });
    vi.stubEnv("COMMENTARY_MODEL_ID", CALLABLE_ENV.COMMENTARY_MODEL_ID);
    vi.stubEnv("AI_GATEWAY_API_KEY", CALLABLE_ENV.AI_GATEWAY_API_KEY);
    vi.stubEnv("COMMENTARY_INPUT_USD_PER_MILLION", CALLABLE_ENV.COMMENTARY_INPUT_USD_PER_MILLION);
    vi.stubEnv("COMMENTARY_OUTPUT_USD_PER_MILLION", CALLABLE_ENV.COMMENTARY_OUTPUT_USD_PER_MILLION);
    vi.stubEnv("COMMENTARY_REASONING_EFFORT", "");
    mocks.findMany.mockResolvedValue([]);
    mocks.loadCommentaryWeekView.mockResolvedValue(view);
  });

  it("runs the checker loop without writing a commentary row", async () => {
    mocks.generateText.mockResolvedValue(
      modelResult([line(view[0], "Alice took Buffalo for two.")], 1_000),
    );

    const result = await runCommentaryComparisonPass({
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      weekNumber: WEEK,
    });

    expect(result.outcome).toBe("completed");
    expect(result.sentences).toEqual(["Alice took Buffalo for two."]);
    expect(result.callCount).toBeGreaterThan(0);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.ensureLeaguePersons).not.toHaveBeenCalled();
  });

  it("refuses to run when the league hold is off", async () => {
    mocks.leagueFindUnique.mockResolvedValue({
      commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
      commentaryDebug: false,
    });

    await expect(
      runCommentaryComparisonPass({
        leagueId: LEAGUE_ID,
        nflSeasonYear: YEAR,
        weekNumber: WEEK,
      }),
    ).rejects.toThrow("commentary comparison needs the league hold on");
    expect(mocks.generateText).not.toHaveBeenCalled();
  });
});
