import { CommentaryRunStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

const findUnique = vi.fn();
const generateText = vi.fn();
const loadCommentaryWeekView = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    commentaryRun: {
      findUnique: (...args: unknown[]) => findUnique(...args),
    },
    $disconnect: vi.fn(),
  },
}));

vi.mock("../src/lib/commentary/week-view", () => ({
  loadCommentaryWeekView: (...args: unknown[]) => loadCommentaryWeekView(...args),
}));

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return {
    ...actual,
    generateText: (...args: unknown[]) => generateText(...args),
  };
});

import {
  gradeStoredCommentaryCli,
  gradeStoredCommentaryRun,
  loadStoredCommentaryBook,
  loadStoredCommentaryRun,
} from "./grade-stored-commentary";

const DIGEST = { year: 2026, week: 4 };

describe("gradeStoredCommentaryRun", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fails a missing run with a health signal and does not regenerate", async () => {
    findUnique.mockResolvedValue(null);
    const run = await loadStoredCommentaryRun({
      leagueId: "league-1",
      year: 2026,
      week: 4,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: {
        leagueId_nflSeasonYear_weekNumber: {
          leagueId: "league-1",
          nflSeasonYear: 2026,
          weekNumber: 4,
        },
      },
      select: { status: true, sentences: true },
    });
    const result = gradeStoredCommentaryRun(run, DIGEST);
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/health: no stored commentary run/);
    expect(generateText).not.toHaveBeenCalled();
  });

  it("grades completed sentences without a model call", async () => {
    findUnique.mockResolvedValue({
      status: CommentaryRunStatus.COMPLETED,
      sentences: [QUIET_WEEK_SENTENCE],
    });
    const run = await loadStoredCommentaryRun({
      leagueId: "league-1",
      year: 2026,
      week: 4,
    });
    const result = gradeStoredCommentaryRun(run, DIGEST);
    expect(result).toEqual({ ok: true, message: "pass" });
    expect(generateText).not.toHaveBeenCalled();
  });

  it("fails a stored note that matches a named failure mode", () => {
    const result = gradeStoredCommentaryRun(
      {
        status: CommentaryRunStatus.COMPLETED,
        sentences: ["This is league history from 2024."],
      },
      DIGEST,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/banned-phrase/);
    expect(generateText).not.toHaveBeenCalled();
  });

  it.each([CommentaryRunStatus.STOPPED, CommentaryRunStatus.STARTED] as const)(
    "fails a %s run as a health signal",
    (status) => {
      const result = gradeStoredCommentaryRun(
        { status, sentences: [QUIET_WEEK_SENTENCE] },
        DIGEST,
      );
      expect(result.ok).toBe(false);
      expect(result.message).toMatch(new RegExp(`health: stored commentary run is ${status}`));
    },
  );

  it("fails a completed run that stored no sentences", () => {
    const result = gradeStoredCommentaryRun(
      { status: CommentaryRunStatus.COMPLETED, sentences: [] },
      DIGEST,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/health: completed commentary run stored no sentences/);
  });

  it("fails a lone current-season note when digest year and week are supplied", () => {
    const result = gradeStoredCommentaryRun(
      {
        status: CommentaryRunStatus.COMPLETED,
        sentences: ["Alice's 2026 finish is on the book."],
      },
      DIGEST,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/lone-current-season/);
  });

  it("loads the week-view book so year-to-date checks can see digest-year rows", async () => {
    const book = [
      {
        personId: "person-alice",
        userDisplayName: "Alice",
        year: 2026,
        week: 4,
        outcome: "WIN" as const,
        points: 2,
        teamAbbreviation: "BUF",
      },
      {
        personId: "person-alice",
        userDisplayName: "Alice",
        year: 2024,
        week: 4,
        outcome: "WIN" as const,
        points: 2,
        teamAbbreviation: "BUF",
      },
    ];
    loadCommentaryWeekView.mockResolvedValue(book);
    const loaded = await loadStoredCommentaryBook({
      leagueId: "league-1",
      year: 2026,
      week: 4,
    });
    expect(loadCommentaryWeekView).toHaveBeenCalledWith({
      leagueId: "league-1",
      nflSeasonYear: 2026,
      weekNumber: 4,
    });
    const result = gradeStoredCommentaryRun(
      {
        status: CommentaryRunStatus.COMPLETED,
        sentences: [
          "Alice won 4 weeks in a row to open 2024, weeks 1 through 4. Week 4 was a 2-point win on BUF.",
        ],
      },
      DIGEST,
      loaded,
    );
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/missing-year-to-date/);
  });

  it("grades through the CLI helper with the week-view book", async () => {
    const book = [
      {
        personId: "person-alice",
        userDisplayName: "Alice",
        year: 2026,
        week: 4,
        outcome: "WIN" as const,
        points: 2,
        teamAbbreviation: "BUF",
      },
      {
        personId: "person-alice",
        userDisplayName: "Alice",
        year: 2024,
        week: 4,
        outcome: "WIN" as const,
        points: 2,
        teamAbbreviation: "BUF",
      },
    ];
    findUnique.mockResolvedValue({
      status: CommentaryRunStatus.COMPLETED,
      sentences: [
        "Alice won 4 weeks in a row to open 2024, weeks 1 through 4. Week 4 was a 2-point win on BUF.",
      ],
    });
    loadCommentaryWeekView.mockResolvedValue(book);
    const result = await gradeStoredCommentaryCli([
      "league-1",
      "2026",
      "4",
    ]);
    expect(loadCommentaryWeekView).toHaveBeenCalledWith({
      leagueId: "league-1",
      nflSeasonYear: 2026,
      weekNumber: 4,
    });
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/missing-year-to-date/);
  });
});
