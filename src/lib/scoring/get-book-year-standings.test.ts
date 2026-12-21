import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

import { getBookYearStandings } from "./get-book-year-standings";

const LEAGUE_ID = "league-1";
const YEAR = 2023;

type BookFixture = {
  outcome: "WIN" | "LOSS" | "TIE";
  points: number;
  leaguePerson: {
    id: string;
    displayName: string | null;
    membership: {
      id: string;
      user: { name: string | null; email: string; image?: string | null };
    } | null;
  };
};

function makePrisma(rows: BookFixture[]) {
  return {
    bookRow: {
      findMany: vi.fn().mockResolvedValue(
        rows.map((row) => ({
          ...row,
          leaguePerson: {
            ...row.leaguePerson,
            membership: row.leaguePerson.membership
              ? {
                  ...row.leaguePerson.membership,
                  user: { image: null, ...row.leaguePerson.membership.user },
                }
              : null,
          },
        })),
      ),
    },
  } as unknown as PrismaClient;
}

describe("getBookYearStandings", () => {
  it("aggregates book rows for persons who have a row that year", async () => {
    const result = await getBookYearStandings(
      makePrisma([
        {
          outcome: "WIN",
          points: 2,
          leaguePerson: {
            id: "person-a",
            displayName: "Alice",
            membership: {
              id: "mem-a",
              user: { name: "Alice", email: "alice@example.com" },
            },
          },
        },
        {
          outcome: "LOSS",
          points: 0,
          leaguePerson: {
            id: "person-a",
            displayName: "Alice",
            membership: {
              id: "mem-a",
              user: { name: "Alice", email: "alice@example.com" },
            },
          },
        },
        {
          outcome: "WIN",
          points: 1,
          leaguePerson: {
            id: "person-b",
            displayName: null,
            membership: null,
          },
        },
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR },
    );

    expect(result.map((entry) => entry.membershipId)).toEqual(["mem-a", "person-b"]);
    expect(result[0]).toMatchObject({
      displayName: "Alice",
      totalPoints: 2,
      wins: 1,
      losses: 1,
      ties: 0,
      missedWeeks: 0,
      rank: 1,
    });
    expect(result[1]).toMatchObject({
      displayName: "Player",
      totalPoints: 1,
      wins: 1,
      missedWeeks: 0,
      rank: 2,
    });
  });

  it("queries book rows for that league and season year", async () => {
    const prisma = makePrisma([]);
    await getBookYearStandings(prisma, { leagueId: LEAGUE_ID, nflSeasonYear: YEAR });

    expect(prisma.bookRow.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          nflSeasonYear: YEAR,
          leaguePerson: { leagueId: LEAGUE_ID },
        },
      }),
    );
  });

  it("uses the person display name when unlinked, and Player when blank", async () => {
    const result = await getBookYearStandings(
      makePrisma([
        {
          outcome: "WIN",
          points: 1,
          leaguePerson: {
            id: "person-named",
            displayName: "  Casey  ",
            membership: null,
          },
        },
        {
          outcome: "LOSS",
          points: 0,
          leaguePerson: {
            id: "person-blank",
            displayName: "   ",
            membership: null,
          },
        },
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR },
    );

    expect(result.find((entry) => entry.membershipId === "person-named")?.displayName).toBe(
      "Casey",
    );
    expect(result.find((entry) => entry.membershipId === "person-blank")?.displayName).toBe(
      "Player",
    );
  });

  it("uses userDisplayName and membership id when the person is linked", async () => {
    const result = await getBookYearStandings(
      makePrisma([
        {
          outcome: "TIE",
          points: 0,
          leaguePerson: {
            id: "person-a",
            displayName: "Old Label",
            membership: {
              id: "mem-a",
              user: {
                name: null,
                email: "anon@example.com",
                image: "https://example.com/a.jpg",
              },
            },
          },
        },
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR },
    );

    expect(result[0]).toMatchObject({
      membershipId: "mem-a",
      displayName: "anon@example.com",
      imageUrl: "https://example.com/a.jpg",
      ties: 1,
      missedWeeks: 0,
    });
  });

  it("sorts by points, then wins, then name, and shares rank on a points tie", async () => {
    const result = await getBookYearStandings(
      makePrisma([
        {
          outcome: "WIN",
          points: 2,
          leaguePerson: {
            id: "person-b",
            displayName: "Bob",
            membership: null,
          },
        },
        {
          outcome: "WIN",
          points: 2,
          leaguePerson: {
            id: "person-a",
            displayName: "Alice",
            membership: null,
          },
        },
        {
          outcome: "WIN",
          points: 1,
          leaguePerson: {
            id: "person-c",
            displayName: "Carol",
            membership: null,
          },
        },
      ]),
      { leagueId: LEAGUE_ID, nflSeasonYear: YEAR },
    );

    expect(result.map((entry) => entry.displayName)).toEqual(["Alice", "Bob", "Carol"]);
    expect(result.map((entry) => entry.rank)).toEqual([1, 1, 3]);
  });

  it("returns an empty list when the year has no book rows", async () => {
    const result = await getBookYearStandings(makePrisma([]), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: YEAR,
    });
    expect(result).toEqual([]);
  });
});
