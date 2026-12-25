import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { cache } from "react";

import { isSuperuserEmail, type SuperuserEnv } from "@/lib/auth/is-superuser";
import { prisma } from "@/lib/db";
import { isLeagueParticipantRole } from "@/lib/league/participant-membership";

export type LeagueAccessMembership = {
  id: string;
  role: LeagueMembershipRole;
  userId: string;
  leagueId: string;
};

export type LeagueAccessLeague = {
  id: string;
  name: string;
  isTestLeague: boolean;
  commentaryEnabled: boolean;
  commentaryDebug: boolean;
  commentaryWeeklyCeilingUsd: Prisma.Decimal;
  createdAt: Date;
};

export type LeagueAccess = {
  /** Null when a superuser is viewing a league they did not join. Never a synthetic id. */
  membership: LeagueAccessMembership | null;
  league: LeagueAccessLeague;
  isSuperuser: boolean;
  isAdmin: boolean;
  isParticipant: boolean;
  /**
   * True when a superuser is viewing, or the membership has a participation row for the
   * league's greatest `Season.nflSeasonYear`. Role `isParticipant` is not enough for writes.
   */
  hasCurrentSeasonParticipation: boolean;
};

const leagueSelect = {
  id: true,
  name: true,
  isTestLeague: true,
  commentaryEnabled: true,
  commentaryDebug: true,
  commentaryWeeklyCeilingUsd: true,
  createdAt: true,
} as const;

/**
 * Pure access flags. `null` when the league is missing, or the user is neither a member nor superuser.
 */
export function resolveLeagueAccess(args: {
  userEmail: string | null | undefined;
  membership: LeagueAccessMembership | null;
  league: LeagueAccessLeague | null;
  env?: SuperuserEnv;
}): LeagueAccess | null {
  const { userEmail, membership, league, env } = args;
  if (!league) {
    return null;
  }
  const isSuperuser = isSuperuserEmail(userEmail, env);
  if (!membership && !isSuperuser) {
    return null;
  }
  const isParticipant =
    membership != null && isLeagueParticipantRole(membership.role) && !isSuperuser;
  const isAdmin = isSuperuser || membership?.role === LeagueMembershipRole.ADMIN;
  return {
    membership,
    league,
    isSuperuser,
    isAdmin,
    isParticipant,
    hasCurrentSeasonParticipation: isSuperuser || isParticipant,
  };
}

/** Returning member who can review earlier years and has not accepted the current season. */
export function isPastOnlyLeagueReview(access: LeagueAccess): boolean {
  return (
    !access.isSuperuser &&
    access.membership != null &&
    !access.hasCurrentSeasonParticipation
  );
}

/** Current-season pages, writes, and admin surfaces. Superuser stays open. */
export function hasCurrentSeasonLeagueAccess(access: LeagueAccess): boolean {
  return access.isSuperuser || access.hasCurrentSeasonParticipation;
}

async function membershipHasPastYearReview(args: {
  leagueId: string;
  membershipId: string;
  currentSeasonYear: number;
}): Promise<boolean> {
  const earlierParticipation = await prisma.seasonParticipation.findFirst({
    where: {
      leagueMembershipId: args.membershipId,
      nflSeasonYear: { lt: args.currentSeasonYear },
    },
    select: { id: true },
  });
  if (earlierParticipation) {
    return true;
  }
  const bookRow = await prisma.bookRow.findFirst({
    where: {
      nflSeasonYear: { lt: args.currentSeasonYear },
      leaguePerson: {
        leagueId: args.leagueId,
        leagueMembershipId: args.membershipId,
      },
    },
    select: { id: true },
  });
  return bookRow != null;
}

export async function loadLeagueAccess(
  userId: string,
  leagueId: string,
  env: SuperuserEnv = process.env as SuperuserEnv,
): Promise<LeagueAccess | null> {
  const [membershipRow, user] = await Promise.all([
    prisma.leagueMembership.findUnique({
      where: { userId_leagueId: { userId, leagueId } },
      select: {
        id: true,
        role: true,
        userId: true,
        leagueId: true,
        league: { select: leagueSelect },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    }),
  ]);

  if (membershipRow?.league) {
    const membership = {
      id: membershipRow.id,
      role: membershipRow.role,
      userId: membershipRow.userId,
      leagueId: membershipRow.leagueId,
    };
    let hasCurrentSeasonParticipation = true;
    if (!isSuperuserEmail(user?.email, env)) {
      const currentSeason = await prisma.season.findFirst({
        where: { leagueId },
        orderBy: { nflSeasonYear: "desc" },
        select: { nflSeasonYear: true },
      });
      if (!currentSeason) {
        return null;
      }
      const participation = await prisma.seasonParticipation.findUnique({
        where: {
          leagueMembershipId_nflSeasonYear: {
            leagueMembershipId: membership.id,
            nflSeasonYear: currentSeason.nflSeasonYear,
          },
        },
        select: { id: true },
      });
      if (!participation) {
        const canReviewPastYears = await membershipHasPastYearReview({
          leagueId,
          membershipId: membership.id,
          currentSeasonYear: currentSeason.nflSeasonYear,
        });
        if (!canReviewPastYears) {
          return null;
        }
        hasCurrentSeasonParticipation = false;
      }
    }
    const access = resolveLeagueAccess({
      userEmail: user?.email,
      membership,
      league: membershipRow.league,
      env,
    });
    return access ? { ...access, hasCurrentSeasonParticipation } : null;
  }

  if (!isSuperuserEmail(user?.email, env)) {
    return null;
  }

  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    select: leagueSelect,
  });

  return resolveLeagueAccess({
    userEmail: user?.email,
    membership: null,
    league,
    env,
  });
}

/**
 * Dedupes membership + league lookup within a single RSC request
 * (layout + page both need the same `(userId, leagueId)` pair).
 *
 * Returns `null` when the league is missing, the user is neither a member nor the superuser,
 * a non-superuser league has no season, or a non-superuser membership has no current-year
 * participation and no earlier participation or book row.
 */
export const getLeagueAccess = cache(loadLeagueAccess);
