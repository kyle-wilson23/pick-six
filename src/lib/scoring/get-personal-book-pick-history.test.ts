import { PickOutcome } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

import { getPersonalBookPickHistory } from "./get-personal-book-pick-history";

const LEAGUE_ID = "league-1";
const YEAR = 2023;
const MEMBERSHIP_ID = "mem-1";

function makeRow(overrides: {
  weekNumber: number;
  outcome?: PickOutcome;
  points?: number;
  team?: { abbreviation: string; name: string } | null;
}) {
  return {
    weekNumber: overrides.weekNumber,
    outcome: overrides.outcome ?? PickOutcome.WIN,
    points: overrides.points ?? 1,
    team: overrides.team === undefined ? { abbreviation: "KC", name: "Kansas City Chiefs" } : overrides.team,
  };
}

function makePrisma(rows: ReturnType<typeof makeRow>[] = []) {
  return {
    bookRow: {
      findMany: vi.fn().mockResolvedValue(rows),
    },
  } as unknown as PrismaClient;
}

describe("getPersonalBookPickHistory", () => {
  it("queries only this membership's book rows for the year", async () => {
    const prisma = makePrisma([]);
    await getPersonalBookPickHistory(prisma, {
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      membershipId: MEMBERSHIP_ID,
    });

    expect(prisma.bookRow.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          nflSeasonYear: YEAR,
          leaguePerson: {
            leagueId: LEAGUE_ID,
            leagueMembershipId: MEMBERSHIP_ID,
          },
        },
        orderBy: { weekNumber: "asc" },
        select: {
          weekNumber: true,
          outcome: true,
          points: true,
          team: { select: { abbreviation: true, name: true } },
        },
      }),
    );
  });

  it("maps book rows into personal pick history with anti-jailed false", async () => {
    const result = await getPersonalBookPickHistory(
      makePrisma([
        makeRow({
          weekNumber: 1,
          outcome: PickOutcome.WIN,
          points: 2,
          team: { abbreviation: "SF", name: "San Francisco 49ers" },
        }),
        makeRow({
          weekNumber: 2,
          outcome: PickOutcome.LOSS,
          points: 0,
          team: { abbreviation: "BUF", name: "Buffalo Bills" },
        }),
        makeRow({
          weekNumber: 3,
          outcome: PickOutcome.TIE,
          points: 0,
        }),
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR, membershipId: MEMBERSHIP_ID },
    );

    expect(result.entries).toEqual([
      {
        nflWeekNumber: 1,
        teamAbbreviation: "SF",
        teamName: "San Francisco 49ers",
        antiJailedBonus: false,
        outcome: "WIN",
        pointsEarned: 2,
      },
      {
        nflWeekNumber: 2,
        teamAbbreviation: "BUF",
        teamName: "Buffalo Bills",
        antiJailedBonus: false,
        outcome: "LOSS",
        pointsEarned: 0,
      },
      {
        nflWeekNumber: 3,
        teamAbbreviation: "KC",
        teamName: "Kansas City Chiefs",
        antiJailedBonus: false,
        outcome: "TIE",
        pointsEarned: 0,
      },
    ]);
    expect(result.totalPoints).toBe(2);
    expect(result.wins).toBe(1);
    expect(result.losses).toBe(1);
    expect(result.ties).toBe(1);
  });

  it("keeps a book row whose team is missing", async () => {
    const result = await getPersonalBookPickHistory(
      makePrisma([
        makeRow({
          weekNumber: 4,
          outcome: PickOutcome.WIN,
          points: 1,
          team: null,
        }),
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR, membershipId: MEMBERSHIP_ID },
    );

    expect(result.entries).toEqual([
      {
        nflWeekNumber: 4,
        teamAbbreviation: null,
        teamName: null,
        antiJailedBonus: false,
        outcome: "WIN",
        pointsEarned: 1,
      },
    ]);
    expect(result.totalPoints).toBe(1);
    expect(result.wins).toBe(1);
  });

  it("returns empty history when the year has no book rows", async () => {
    const result = await getPersonalBookPickHistory(makePrisma([]), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
      membershipId: MEMBERSHIP_ID,
    });

    expect(result).toEqual({
      entries: [],
      totalPoints: 0,
      wins: 0,
      losses: 0,
      ties: 0,
    });
  });
});
