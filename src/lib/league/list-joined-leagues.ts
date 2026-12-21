import type { LeagueMembershipRole } from "@prisma/client";

import { prisma } from "@/lib/db";

import {
  type LeagueWithCurrentSeasonChunk,
  toAdministeredLeagueRows,
} from "./list-administered-leagues";
import { getCurrentNflSeasonYear } from "./nfl-season";
import { sortLeaguesByRecentVisit } from "./sort-leagues-by-recent-visit";

export type JoinedLeagueWithCurrentSeasonRow = {
  league: { id: string; name: string; isTestLeague: boolean; createdAt: Date };
  role: LeagueMembershipRole;
  lastVisitedAt: Date | null;
  inCurrentSeason: boolean;
  season: null | {
    id: string;
    nflSeasonYear: number;
    firstCompetitionWeek: number;
    firstCompetitionWeekLockedAt: Date | null;
    preSeasonInitializedAt: Date | null;
    updatedAt: Date;
  };
};

export function mapMembershipsToJoinedRows(
  memberships: Array<{
    role: LeagueMembershipRole;
    lastVisitedAt: Date | null;
    inCurrentSeason?: boolean;
    league: LeagueWithCurrentSeasonChunk;
  }>,
): JoinedLeagueWithCurrentSeasonRow[] {
  const rows = memberships.map((m) => {
    const [row] = toAdministeredLeagueRows([m.league]);
    return {
      league: row.league,
      role: m.role,
      lastVisitedAt: m.lastVisitedAt,
      inCurrentSeason: m.inCurrentSeason ?? true,
      season: row.season,
    };
  });
  return sortLeaguesByRecentVisit(rows);
}

function membershipCanAppearInJoinedLists(args: {
  currentSeasonYear: number | null;
  participationYears: readonly number[];
  bookYears: readonly number[];
}): { listed: boolean; inCurrentSeason: boolean } {
  const { currentSeasonYear, participationYears, bookYears } = args;
  if (currentSeasonYear == null) {
    return { listed: false, inCurrentSeason: false };
  }
  const inCurrentSeason = participationYears.includes(currentSeasonYear);
  if (inCurrentSeason) {
    return { listed: true, inCurrentSeason: true };
  }
  const hasEarlierParticipation = participationYears.some((year) => year < currentSeasonYear);
  const hasEarlierBookYear = bookYears.some((year) => year < currentSeasonYear);
  if (hasEarlierParticipation || hasEarlierBookYear) {
    return { listed: true, inCurrentSeason: false };
  }
  return { listed: false, inCurrentSeason: false };
}

/**
 * Leagues the user belongs to (**ADMIN** or **MEMBER**), with the current NFL season row when
 * present (Story 2.5). Sorted by most recently visited, then name (Story 9.5). Both roles are
 * participant roles for authorization (`isLeagueParticipantRole` in Story 2.6); do not filter to **MEMBER** only here.
 *
 * Past-year returners stay listed. Ghost memberships with no participation and no book row are omitted.
 */
export async function listJoinedLeaguesWithCurrentSeason(
  userId: string,
  nflSeasonYear: number = getCurrentNflSeasonYear(),
): Promise<JoinedLeagueWithCurrentSeasonRow[]> {
  const memberships = await prisma.leagueMembership.findMany({
    where: { userId },
    include: {
      league: {
        include: {
          seasons: {
            where: { nflSeasonYear },
            take: 1,
          },
        },
      },
      seasonParticipations: {
        select: { nflSeasonYear: true },
      },
      leaguePerson: {
        select: {
          bookRows: {
            select: { nflSeasonYear: true },
            distinct: ["nflSeasonYear"],
          },
        },
      },
    },
  });

  const leagueIds = [...new Set(memberships.map((membership) => membership.leagueId))];
  const latestSeasons =
    leagueIds.length === 0
      ? []
      : await prisma.season.findMany({
          where: { leagueId: { in: leagueIds } },
          orderBy: { nflSeasonYear: "desc" },
          select: { leagueId: true, nflSeasonYear: true },
        });
  const currentYearByLeague = new Map<string, number>();
  for (const season of latestSeasons) {
    if (!currentYearByLeague.has(season.leagueId)) {
      currentYearByLeague.set(season.leagueId, season.nflSeasonYear);
    }
  }

  const visible = memberships.flatMap((membership) => {
    const currentSeasonYear = currentYearByLeague.get(membership.leagueId) ?? null;
    const visibility = membershipCanAppearInJoinedLists({
      currentSeasonYear,
      participationYears: membership.seasonParticipations.map((row) => row.nflSeasonYear),
      bookYears: membership.leaguePerson?.bookRows.map((row) => row.nflSeasonYear) ?? [],
    });
    if (!visibility.listed) {
      return [];
    }
    return [
      {
        role: membership.role,
        lastVisitedAt: membership.lastVisitedAt,
        inCurrentSeason: visibility.inCurrentSeason,
        league: membership.league,
      },
    ];
  });

  return mapMembershipsToJoinedRows(visible);
}

export { describeSeasonForParticipant } from "./describe-season-for-participant";
