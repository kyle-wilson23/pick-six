import { LeagueMembershipRole } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findManyMemberships = vi.hoisted(() => vi.fn());
const findManySeasons = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    leagueMembership: { findMany: findManyMemberships },
    season: { findMany: findManySeasons },
  },
}));

import {
  listJoinedLeaguesWithCurrentSeason,
  mapMembershipsToJoinedRows,
} from "./list-joined-leagues";

describe("mapMembershipsToJoinedRows", () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");

  it("preserves league name order when memberships are already sorted", () => {
    const rows = mapMembershipsToJoinedRows([
      {
        role: LeagueMembershipRole.MEMBER,
        lastVisitedAt: null,
        league: { id: "a", name: "Alpha", isTestLeague: false, createdAt, seasons: [] },
      },
      {
        role: LeagueMembershipRole.ADMIN,
        lastVisitedAt: null,
        league: { id: "b", name: "Beta", isTestLeague: true, createdAt, seasons: [] },
      },
    ]);
    expect(rows.map((r) => r.league.name)).toEqual(["Alpha", "Beta"]);
    expect(rows.map((r) => r.league.isTestLeague)).toEqual([false, true]);
  });

  it("sorts by most recently visited, then name", () => {
    const t1 = new Date("2026-07-01T12:00:00.000Z");
    const t2 = new Date("2026-07-15T12:00:00.000Z");
    const rows = mapMembershipsToJoinedRows([
      {
        role: LeagueMembershipRole.MEMBER,
        lastVisitedAt: null,
        league: { id: "a", name: "Alpha", isTestLeague: false, createdAt, seasons: [] },
      },
      {
        role: LeagueMembershipRole.MEMBER,
        lastVisitedAt: t2,
        league: { id: "b", name: "Beta", isTestLeague: false, createdAt, seasons: [] },
      },
      {
        role: LeagueMembershipRole.MEMBER,
        lastVisitedAt: t1,
        league: { id: "c", name: "Charlie", isTestLeague: false, createdAt, seasons: [] },
      },
    ]);
    expect(rows.map((r) => r.league.name)).toEqual(["Beta", "Charlie", "Alpha"]);
  });

  it("carries membership role for each league", () => {
    const rows = mapMembershipsToJoinedRows([
      {
        role: LeagueMembershipRole.ADMIN,
        lastVisitedAt: null,
        league: { id: "x", name: "Zed", isTestLeague: false, createdAt, seasons: [] },
      },
    ]);
    expect(rows[0]?.role).toBe(LeagueMembershipRole.ADMIN);
  });

  it("maps season chunk like administered leagues helper", () => {
    const updatedAt = new Date("2026-04-01T12:00:00.000Z");
    const rows = mapMembershipsToJoinedRows([
      {
        role: LeagueMembershipRole.MEMBER,
        lastVisitedAt: null,
        league: {
          id: "league-1",
          name: "Q",
          isTestLeague: true,
          createdAt,
          seasons: [
            {
              id: "season-1",
              nflSeasonYear: 2026,
              firstCompetitionWeek: 3,
              firstCompetitionWeekLockedAt: null,
              preSeasonInitializedAt: null,
              updatedAt,
            },
          ],
        },
      },
    ]);
    expect(rows[0]?.league.isTestLeague).toBe(true);
    expect(rows[0]?.season).toEqual({
      id: "season-1",
      nflSeasonYear: 2026,
      firstCompetitionWeek: 3,
      firstCompetitionWeekLockedAt: null,
      preSeasonInitializedAt: null,
      updatedAt,
    });
  });
});

describe("listJoinedLeaguesWithCurrentSeason", () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");

  beforeEach(() => {
    vi.clearAllMocks();
    findManySeasons.mockResolvedValue([{ leagueId: "lg-1", nflSeasonYear: 2026 }]);
  });

  function membership(args: {
    participationYears: number[];
    bookYears?: number[];
  }) {
    return {
      role: LeagueMembershipRole.MEMBER,
      lastVisitedAt: null,
      leagueId: "lg-1",
      league: {
        id: "lg-1",
        name: "Sunday League",
        isTestLeague: false,
        createdAt,
        seasons: [],
      },
      seasonParticipations: args.participationYears.map((nflSeasonYear) => ({ nflSeasonYear })),
      leaguePerson:
        args.bookYears == null
          ? null
          : { bookRows: args.bookYears.map((nflSeasonYear) => ({ nflSeasonYear })) },
    };
  }

  it("keeps a past-year returner and marks them out of the current season", async () => {
    findManyMemberships.mockResolvedValue([membership({ participationYears: [2025] })]);

    const rows = await listJoinedLeaguesWithCurrentSeason("user-1", 2026);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      league: { id: "lg-1" },
      inCurrentSeason: false,
    });
  });

  it("keeps a book-only returner", async () => {
    findManyMemberships.mockResolvedValue([
      membership({ participationYears: [], bookYears: [2023] }),
    ]);

    const rows = await listJoinedLeaguesWithCurrentSeason("user-1", 2026);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.inCurrentSeason).toBe(false);
  });

  it("omits a ghost membership with no participation and no book row", async () => {
    findManyMemberships.mockResolvedValue([membership({ participationYears: [] })]);

    await expect(listJoinedLeaguesWithCurrentSeason("user-1", 2026)).resolves.toEqual([]);
  });

  it("keeps a current-season participant", async () => {
    findManyMemberships.mockResolvedValue([membership({ participationYears: [2026, 2025] })]);

    const rows = await listJoinedLeaguesWithCurrentSeason("user-1", 2026);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.inCurrentSeason).toBe(true);
  });

  it("marks current-season membership from the league greatest season year, not the clock year", async () => {
    findManySeasons.mockResolvedValue([{ leagueId: "lg-1", nflSeasonYear: 2025 }]);
    findManyMemberships.mockResolvedValue([membership({ participationYears: [2025] })]);

    const rows = await listJoinedLeaguesWithCurrentSeason("user-1", 2026);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.inCurrentSeason).toBe(true);
  });
});
