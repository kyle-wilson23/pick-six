import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

import { scoreNflWeek } from "./score-nfl-week";

const HOME = "team-home";
const AWAY = "team-away";
const OTHER = "team-other";
const SEASON_YEAR = 2026;
const WEEK = 1;

beforeEach(() => {
  vi.clearAllMocks();
});

type MockPick = { id: string; teamId: string; antiJailedBonus: boolean };

function makePrisma({
  finalGames = [],
  picks = [],
  pickUpdate = vi.fn().mockResolvedValue({}),
  isTestLeague = false,
}: {
  finalGames?: Array<{
    homeTeamId: string;
    awayTeamId: string;
    homeScore: number | null;
    awayScore: number | null;
  }>;
  picks?: MockPick[];
  pickUpdate?: ReturnType<typeof vi.fn>;
  isTestLeague?: boolean;
} = {}) {
  const pickFindMany = vi.fn().mockResolvedValue(picks);
  return {
    league: {
      findUnique: vi.fn().mockResolvedValue({ isTestLeague }),
    },
    nflGame: {
      findMany: vi.fn().mockResolvedValue(finalGames),
    },
    leagueSimGame: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    pick: {
      findMany: pickFindMany,
    },
    $transaction: vi.fn().mockImplementation((fn: (tx: unknown) => Promise<unknown>) =>
      fn({ pick: { update: pickUpdate } }),
    ),
    _pickFindMany: pickFindMany,
  } as unknown as PrismaClient & { _pickFindMany: ReturnType<typeof vi.fn> };
}

const FINAL_HOME_WIN = {
  homeTeamId: HOME,
  awayTeamId: AWAY,
  homeScore: 27,
  awayScore: 20,
};

describe("scoreNflWeek", () => {
  it("scores standard win as WIN/1pt and sets scoredAt", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    const result = await scoreNflWeek(
      makePrisma({
        finalGames: [FINAL_HOME_WIN],
        picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    expect(result).toEqual({ ok: true, scored: 1, skipped: 0 });
    expect(pickUpdate).toHaveBeenCalledOnce();
    const data = pickUpdate.mock.calls[0][0].data as Record<string, unknown>;
    expect(data.outcome).toBe("WIN");
    expect(data.pointsEarned).toBe(1);
    expect(data.scoredAt).toBeInstanceOf(Date);
  });

  it("scores anti-jailed win as WIN/2pt", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    await scoreNflWeek(
      makePrisma({
        finalGames: [{ homeTeamId: HOME, awayTeamId: AWAY, homeScore: 14, awayScore: 21 }],
        picks: [{ id: "pick-1", teamId: AWAY, antiJailedBonus: true }],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    const data = pickUpdate.mock.calls[0][0].data as Record<string, unknown>;
    expect(data.outcome).toBe("WIN");
    expect(data.pointsEarned).toBe(2);
  });

  it("scores loss as LOSS/0pt", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    await scoreNflWeek(
      makePrisma({
        finalGames: [FINAL_HOME_WIN],
        picks: [{ id: "pick-1", teamId: AWAY, antiJailedBonus: false }],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    const data = pickUpdate.mock.calls[0][0].data as Record<string, unknown>;
    expect(data.outcome).toBe("LOSS");
    expect(data.pointsEarned).toBe(0);
  });

  it("scores tie as TIE/0pt", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    await scoreNflWeek(
      makePrisma({
        finalGames: [{ homeTeamId: HOME, awayTeamId: AWAY, homeScore: 24, awayScore: 24 }],
        picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: true }],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    const data = pickUpdate.mock.calls[0][0].data as Record<string, unknown>;
    expect(data.outcome).toBe("TIE");
    expect(data.pointsEarned).toBe(0);
  });

  it("skips picks whose game is not FINAL", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    const result = await scoreNflWeek(
      makePrisma({
        finalGames: [],
        picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    expect(result).toEqual({ ok: true, scored: 0, skipped: 1 });
    expect(pickUpdate).not.toHaveBeenCalled();
  });

  it("returns scored 0 and skipped N when no FINAL games exist", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    const result = await scoreNflWeek(
      makePrisma({
        finalGames: [],
        picks: [
          { id: "pick-1", teamId: HOME, antiJailedBonus: false },
          { id: "pick-2", teamId: AWAY, antiJailedBonus: false },
        ],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    expect(result).toEqual({ ok: true, scored: 0, skipped: 2 });
    expect(pickUpdate).not.toHaveBeenCalled();
  });

  it("is idempotent on re-run and updates scoredAt", async () => {
    vi.useFakeTimers();
    const pickUpdate = vi.fn().mockResolvedValue({});
    const prisma = makePrisma({
      finalGames: [FINAL_HOME_WIN],
      picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
      pickUpdate,
    });

    const t1 = new Date("2026-06-14T12:00:00Z");
    vi.setSystemTime(t1);
    const first = await scoreNflWeek(prisma, { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK });

    const t2 = new Date("2026-06-14T12:01:00Z");
    vi.setSystemTime(t2);
    const second = await scoreNflWeek(prisma, { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK });

    expect(first).toEqual({ ok: true, scored: 1, skipped: 0 });
    expect(second).toEqual({ ok: true, scored: 1, skipped: 0 });
    expect(pickUpdate).toHaveBeenCalledTimes(2);
    const firstScoredAt = pickUpdate.mock.calls[0][0].data.scoredAt as Date;
    const secondScoredAt = pickUpdate.mock.calls[1][0].data.scoredAt as Date;
    expect(firstScoredAt).toEqual(t1);
    expect(secondScoredAt).toEqual(t2);
    expect(secondScoredAt.getTime()).toBeGreaterThan(firstScoredAt.getTime());

    vi.useRealTimers();
  });

  it("scores multiple picks across leagues independently", async () => {
    const pickUpdate = vi.fn().mockResolvedValue({});
    const result = await scoreNflWeek(
      makePrisma({
        finalGames: [
          FINAL_HOME_WIN,
          { homeTeamId: OTHER, awayTeamId: AWAY, homeScore: 10, awayScore: 17 },
        ],
        picks: [
          { id: "pick-1", teamId: HOME, antiJailedBonus: false },
          { id: "pick-2", teamId: AWAY, antiJailedBonus: true },
          { id: "pick-3", teamId: OTHER, antiJailedBonus: false },
        ],
        pickUpdate,
      }),
      { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK },
    );

    expect(result).toEqual({ ok: true, scored: 3, skipped: 0 });
    expect(pickUpdate).toHaveBeenCalledTimes(3);

    const outcomes = pickUpdate.mock.calls.map((call) => {
      const data = call[0].data as { outcome: string; pointsEarned: number };
      return { outcome: data.outcome, pointsEarned: data.pointsEarned };
    });
    expect(outcomes).toContainEqual({ outcome: "WIN", pointsEarned: 1 });
    expect(outcomes).toContainEqual({ outcome: "WIN", pointsEarned: 2 });
    expect(outcomes).toContainEqual({ outcome: "LOSS", pointsEarned: 0 });
  });

  it("without leagueId, pick query excludes test-league seasons", async () => {
    const prisma = makePrisma({
      finalGames: [FINAL_HOME_WIN],
      picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
    });

    await scoreNflWeek(prisma, { nflSeasonYear: SEASON_YEAR, weekNumber: WEEK });

    expect(prisma._pickFindMany).toHaveBeenCalledWith({
      where: {
        nflWeekNumber: WEEK,
        season: {
          nflSeasonYear: SEASON_YEAR,
          league: { isTestLeague: false },
        },
      },
      select: { id: true, teamId: true, antiJailedBonus: true },
    });
  });


  it("with leagueId, pick query includes season.leagueId", async () => {
    const LEAGUE_ID = "league-test-1";
    const prisma = makePrisma({
      finalGames: [FINAL_HOME_WIN],
      picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
    });

    await scoreNflWeek(prisma, {
      nflSeasonYear: SEASON_YEAR,
      weekNumber: WEEK,
      leagueId: LEAGUE_ID,
    });

    expect(prisma._pickFindMany).toHaveBeenCalledWith({
      where: {
        nflWeekNumber: WEEK,
        season: { nflSeasonYear: SEASON_YEAR, leagueId: LEAGUE_ID },
      },
      select: { id: true, teamId: true, antiJailedBonus: true },
    });
  });

  it("with empty-string leagueId, still scopes (does not fall through to unscoped)", async () => {
    const prisma = makePrisma({
      finalGames: [FINAL_HOME_WIN],
      picks: [{ id: "pick-1", teamId: HOME, antiJailedBonus: false }],
    });

    await scoreNflWeek(prisma, {
      nflSeasonYear: SEASON_YEAR,
      weekNumber: WEEK,
      leagueId: "",
    });

    expect(prisma._pickFindMany).toHaveBeenCalledWith({
      where: {
        nflWeekNumber: WEEK,
        season: { nflSeasonYear: SEASON_YEAR, leagueId: "" },
      },
      select: { id: true, teamId: true, antiJailedBonus: true },
    });
  });

  it("with leagueId, only picks returned by scoped query are updated (cross-league isolation)", async () => {
    const LEAGUE_T = "league-test";
    const LEAGUE_P = "league-prod";
    const allPicks = [
      { id: "pick-test", teamId: HOME, antiJailedBonus: false, leagueId: LEAGUE_T },
      { id: "pick-prod", teamId: AWAY, antiJailedBonus: false, leagueId: LEAGUE_P },
    ];
    const pickUpdate = vi.fn().mockResolvedValue({});
    const pickFindMany = vi.fn().mockImplementation(
      ({ where }: { where: { season?: { leagueId?: string } } }) => {
        const leagueId = where.season?.leagueId;
        const filtered = leagueId
          ? allPicks.filter((p) => p.leagueId === leagueId)
          : allPicks;
        return Promise.resolve(
          filtered.map(({ id, teamId, antiJailedBonus }) => ({ id, teamId, antiJailedBonus })),
        );
      },
    );
    const prisma = {
      league: { findUnique: vi.fn().mockResolvedValue({ isTestLeague: false }) },
      nflGame: { findMany: vi.fn().mockResolvedValue([FINAL_HOME_WIN]) },
      leagueSimGame: { findMany: vi.fn().mockResolvedValue([]) },
      pick: { findMany: pickFindMany },
      $transaction: vi.fn().mockImplementation((fn: (tx: unknown) => Promise<unknown>) =>
        fn({ pick: { update: pickUpdate } }),
      ),
    } as unknown as PrismaClient;

    const result = await scoreNflWeek(prisma, {
      nflSeasonYear: SEASON_YEAR,
      weekNumber: WEEK,
      leagueId: LEAGUE_T,
    });

    expect(result).toEqual({ ok: true, scored: 1, skipped: 0 });
    expect(pickUpdate).toHaveBeenCalledOnce();
    expect(pickUpdate.mock.calls[0]![0].where).toEqual({ id: "pick-test" });
    expect(JSON.stringify(pickUpdate.mock.calls)).not.toContain("pick-prod");
  });
});
