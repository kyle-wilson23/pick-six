import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";

import {
  buildLeagueSeasonYearList,
  getLeagueCurrentSeasonYear,
  leagueHasSeasonYear,
  listLeagueSeasonYears,
  parseSeasonYearSearchParam,
  resolveLeagueSeasonYear,
} from "./resolve-league-season-year";

describe("buildLeagueSeasonYearList", () => {
  it("lists the current year even with no participation row, newest first", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: "mem-1",
        participationYears: [2024],
        bookYears: [],
      }),
    ).toEqual([2026, 2024]);
  });

  it("includes earlier participation years, including a year with no picks", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: "mem-1",
        participationYears: [2025, 2024, 2026],
        bookYears: [],
      }),
    ).toEqual([2026, 2025, 2024]);
  });

  it("includes earlier book years on this membership's person", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: "mem-1",
        participationYears: [2026],
        bookYears: [2023, 2022],
      }),
    ).toEqual([2026, 2023, 2022]);
  });

  it("omits an earlier year with neither participation nor a book row", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: "mem-1",
        participationYears: [2026, 2024],
        bookYears: [2022],
      }),
    ).toEqual([2026, 2024, 2022]);
  });

  it("omits the current year for an unaccepted returning member", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: "mem-1",
        participationYears: [2025, 2024],
        bookYears: [2023],
        omitCurrentYear: true,
      }),
    ).toEqual([2025, 2024, 2023]);
  });

  it("lists only the current year for a superuser with no membership", () => {
    expect(
      buildLeagueSeasonYearList({
        currentSeasonYear: 2026,
        membershipId: null,
        participationYears: [2025, 2024],
        bookYears: [2023],
      }),
    ).toEqual([2026]);
  });
});

describe("parseSeasonYearSearchParam", () => {
  it("returns undefined when the param is missing or blank", () => {
    expect(parseSeasonYearSearchParam(undefined)).toBeUndefined();
    expect(parseSeasonYearSearchParam("")).toBeUndefined();
    expect(parseSeasonYearSearchParam("  ")).toBeUndefined();
  });

  it("returns undefined for an invalid year", () => {
    expect(parseSeasonYearSearchParam("nope")).toBeUndefined();
    expect(parseSeasonYearSearchParam("20.26")).toBeUndefined();
    expect(parseSeasonYearSearchParam("1999")).toBeUndefined();
  });

  it("parses a four-digit year, including the first array value", () => {
    expect(parseSeasonYearSearchParam("2024")).toBe(2024);
    expect(parseSeasonYearSearchParam(["2023", "2022"])).toBe(2023);
  });
});

describe("resolveLeagueSeasonYear", () => {
  const years = [2026, 2024, 2023];

  it("defaults a missing year to the current season year", () => {
    expect(
      resolveLeagueSeasonYear({
        requestedYear: undefined,
        years,
        currentSeasonYear: 2026,
      }),
    ).toBe(2026);
  });

  it("defaults an unlisted year to the current season year", () => {
    expect(
      resolveLeagueSeasonYear({
        requestedYear: 2025,
        years,
        currentSeasonYear: 2026,
      }),
    ).toBe(2026);
  });

  it("keeps a listed earlier year", () => {
    expect(
      resolveLeagueSeasonYear({
        requestedYear: 2024,
        years,
        currentSeasonYear: 2026,
      }),
    ).toBe(2024);
  });

  it("defaults a returning member to their most recent listed year", () => {
    const listed = [2024, 2023];
    expect(
      resolveLeagueSeasonYear({
        requestedYear: undefined,
        years: listed,
        currentSeasonYear: 2026,
        fallbackToMostRecentListed: true,
      }),
    ).toBe(2024);
    expect(
      resolveLeagueSeasonYear({
        requestedYear: 2026,
        years: listed,
        currentSeasonYear: 2026,
        fallbackToMostRecentListed: true,
      }),
    ).toBe(2024);
    expect(
      resolveLeagueSeasonYear({
        requestedYear: 2025,
        years: listed,
        currentSeasonYear: 2026,
        fallbackToMostRecentListed: true,
      }),
    ).toBe(2024);
  });
});

describe("getLeagueCurrentSeasonYear", () => {
  it("returns the greatest Season.nflSeasonYear", async () => {
    const db = {
      season: {
        findFirst: vi.fn().mockResolvedValue({ nflSeasonYear: 2026 }),
      },
    } as unknown as PrismaClient;

    await expect(getLeagueCurrentSeasonYear("lg-1", db)).resolves.toBe(2026);
    expect(db.season.findFirst).toHaveBeenCalledWith({
      where: { leagueId: "lg-1" },
      orderBy: { nflSeasonYear: "desc" },
      select: { nflSeasonYear: true },
    });
  });

  it("returns null when the league has no Season", async () => {
    const db = {
      season: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    await expect(getLeagueCurrentSeasonYear("lg-1", db)).resolves.toBeNull();
  });
});

describe("leagueHasSeasonYear", () => {
  it("returns true when a Season row exists for that year", async () => {
    const db = {
      season: {
        findFirst: vi.fn().mockResolvedValue({ id: "season-2024" }),
      },
    } as unknown as PrismaClient;

    await expect(leagueHasSeasonYear("lg-1", 2024, db)).resolves.toBe(true);
    expect(db.season.findFirst).toHaveBeenCalledWith({
      where: { leagueId: "lg-1", nflSeasonYear: 2024 },
      select: { id: true },
    });
  });

  it("returns false when that year has no Season row", async () => {
    const db = {
      season: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    await expect(leagueHasSeasonYear("lg-1", 2023, db)).resolves.toBe(false);
  });
});

describe("listLeagueSeasonYears", () => {
  it("loads participation and book years for a membership", async () => {
    const db = {
      seasonParticipation: {
        findMany: vi.fn().mockResolvedValue([{ nflSeasonYear: 2026 }, { nflSeasonYear: 2024 }]),
      },
      bookRow: {
        findMany: vi.fn().mockResolvedValue([{ nflSeasonYear: 2023 }]),
      },
    } as unknown as PrismaClient;

    await expect(
      listLeagueSeasonYears(
        { leagueId: "lg-1", membershipId: "mem-1", currentSeasonYear: 2026 },
        db,
      ),
    ).resolves.toEqual([2026, 2024, 2023]);
    expect(db.seasonParticipation.findMany).toHaveBeenCalledWith({
      where: { leagueMembershipId: "mem-1" },
      select: { nflSeasonYear: true },
    });
    expect(db.bookRow.findMany).toHaveBeenCalledWith({
      where: {
        leaguePerson: { leagueId: "lg-1", leagueMembershipId: "mem-1" },
      },
      select: { nflSeasonYear: true },
      distinct: ["nflSeasonYear"],
    });
  });

  it("still lists the current year when the membership only has earlier participation", async () => {
    const db = {
      seasonParticipation: {
        findMany: vi.fn().mockResolvedValue([{ nflSeasonYear: 2024 }]),
      },
      bookRow: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    await expect(
      listLeagueSeasonYears(
        { leagueId: "lg-1", membershipId: "mem-1", currentSeasonYear: 2026 },
        db,
      ),
    ).resolves.toEqual([2026, 2024]);
  });

  it("omits the current year when listing years for an unaccepted returning member", async () => {
    const db = {
      seasonParticipation: {
        findMany: vi.fn().mockResolvedValue([{ nflSeasonYear: 2024 }]),
      },
      bookRow: {
        findMany: vi.fn().mockResolvedValue([{ nflSeasonYear: 2023 }]),
      },
    } as unknown as PrismaClient;

    await expect(
      listLeagueSeasonYears(
        {
          leagueId: "lg-1",
          membershipId: "mem-1",
          currentSeasonYear: 2026,
          omitCurrentYear: true,
        },
        db,
      ),
    ).resolves.toEqual([2024, 2023]);
  });

  it("does not query participation or book rows for a superuser with no membership", async () => {
    const db = {
      seasonParticipation: { findMany: vi.fn() },
      bookRow: { findMany: vi.fn() },
    } as unknown as PrismaClient;

    await expect(
      listLeagueSeasonYears(
        { leagueId: "lg-1", membershipId: null, currentSeasonYear: 2026 },
        db,
      ),
    ).resolves.toEqual([2026]);
    expect(db.seasonParticipation.findMany).not.toHaveBeenCalled();
    expect(db.bookRow.findMany).not.toHaveBeenCalled();
  });
});
