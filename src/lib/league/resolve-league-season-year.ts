import type { PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/db";

type SeasonYearDb = Pick<
  PrismaClient,
  "season" | "seasonParticipation" | "bookRow"
>;

/**
 * League current year is the greatest `Season.nflSeasonYear`. Not the NFL clock helper.
 */
export async function getLeagueCurrentSeasonYear(
  leagueId: string,
  db: SeasonYearDb = prisma,
): Promise<number | null> {
  const currentSeason = await db.season.findFirst({
    where: { leagueId },
    orderBy: { nflSeasonYear: "desc" },
    select: { nflSeasonYear: true },
  });
  return currentSeason?.nflSeasonYear ?? null;
}

/**
 * Newest first: current year, plus earlier participation years and earlier book years.
 * Superuser with no membership sees only the current year.
 * Unaccepted returning members omit the current year.
 */
export function buildLeagueSeasonYearList(args: {
  currentSeasonYear: number;
  membershipId: string | null;
  participationYears: readonly number[];
  bookYears: readonly number[];
  omitCurrentYear?: boolean;
}): number[] {
  if (args.membershipId == null) {
    return [args.currentSeasonYear];
  }

  const years = new Set<number>();
  if (!args.omitCurrentYear) {
    years.add(args.currentSeasonYear);
  }
  for (const year of args.participationYears) {
    if (year < args.currentSeasonYear) {
      years.add(year);
    }
  }
  for (const year of args.bookYears) {
    if (year < args.currentSeasonYear) {
      years.add(year);
    }
  }
  return [...years].sort((a, b) => b - a);
}

export async function listLeagueSeasonYears(
  args: {
    leagueId: string;
    membershipId: string | null;
    currentSeasonYear: number;
    omitCurrentYear?: boolean;
  },
  db: SeasonYearDb = prisma,
): Promise<number[]> {
  if (args.membershipId == null) {
    return buildLeagueSeasonYearList({
      currentSeasonYear: args.currentSeasonYear,
      membershipId: null,
      participationYears: [],
      bookYears: [],
    });
  }

  const [participations, bookRows] = await Promise.all([
    db.seasonParticipation.findMany({
      where: { leagueMembershipId: args.membershipId },
      select: { nflSeasonYear: true },
    }),
    db.bookRow.findMany({
      where: {
        leaguePerson: {
          leagueId: args.leagueId,
          leagueMembershipId: args.membershipId,
        },
      },
      select: { nflSeasonYear: true },
      distinct: ["nflSeasonYear"],
    }),
  ]);

  return buildLeagueSeasonYearList({
    currentSeasonYear: args.currentSeasonYear,
    membershipId: args.membershipId,
    participationYears: participations.map((row) => row.nflSeasonYear),
    bookYears: bookRows.map((row) => row.nflSeasonYear),
    omitCurrentYear: args.omitCurrentYear,
  });
}

/**
 * Parses `seasonYear` from search params. Missing, blank, or invalid values are `undefined`
 * so the caller can fall back. Does not 404.
 */
export function parseSeasonYearSearchParam(raw: unknown): number | undefined {
  const s = normalizeSearchParam(raw);
  if (s === undefined) {
    return undefined;
  }
  if (!/^\d+$/.test(s)) {
    return undefined;
  }
  const n = Number.parseInt(s, 10);
  if (!Number.isInteger(n) || n < 2000 || n > 2100) {
    return undefined;
  }
  return n;
}

/**
 * Missing, invalid, or unlisted years resolve to the current season year.
 * Unaccepted returning members fall back to their most recent listed year.
 */
export function resolveLeagueSeasonYear(args: {
  requestedYear: number | undefined;
  years: readonly number[];
  currentSeasonYear: number;
  fallbackToMostRecentListed?: boolean;
}): number {
  if (args.requestedYear != null && args.years.includes(args.requestedYear)) {
    return args.requestedYear;
  }
  if (args.fallbackToMostRecentListed && args.years[0] != null) {
    return args.years[0];
  }
  return args.currentSeasonYear;
}

export async function leagueHasSeasonYear(
  leagueId: string,
  nflSeasonYear: number,
  db: SeasonYearDb = prisma,
): Promise<boolean> {
  const season = await db.season.findFirst({
    where: { leagueId, nflSeasonYear },
    select: { id: true },
  });
  return season != null;
}

function normalizeSearchParam(raw: unknown): string | undefined {
  if (Array.isArray(raw)) {
    return raw[0] != null && raw[0] !== "" ? String(raw[0]) : undefined;
  }
  if (raw == null) {
    return undefined;
  }
  const s = String(raw).trim();
  return s === "" ? undefined : s;
}
