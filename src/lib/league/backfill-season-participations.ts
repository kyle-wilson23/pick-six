import { LeagueMembershipRole, type PrismaClient } from "@prisma/client";

import { isSuperuserEmail, type SuperuserEnv } from "@/lib/auth/is-superuser";

/**
 * One participation row per ADMIN or MEMBER for each league's greatest season year.
 * Skips the normalized `SUPERUSER_EMAIL`. A second run does not add rows.
 * No season means no row.
 */
export async function backfillSeasonParticipations(
  db: PrismaClient,
  env: SuperuserEnv = process.env as SuperuserEnv,
): Promise<void> {
  const seasons = await db.season.findMany({
    select: { leagueId: true, nflSeasonYear: true },
  });

  const greatestYearByLeague = new Map<string, number>();
  for (const season of seasons) {
    const current = greatestYearByLeague.get(season.leagueId);
    if (current == null || season.nflSeasonYear > current) {
      greatestYearByLeague.set(season.leagueId, season.nflSeasonYear);
    }
  }
  if (greatestYearByLeague.size === 0) {
    return;
  }

  const memberships = await db.leagueMembership.findMany({
    where: {
      role: { in: [LeagueMembershipRole.ADMIN, LeagueMembershipRole.MEMBER] },
    },
    select: {
      id: true,
      leagueId: true,
      user: { select: { email: true } },
    },
  });

  const data: { leagueMembershipId: string; nflSeasonYear: number }[] = [];
  for (const membership of memberships) {
    if (isSuperuserEmail(membership.user.email, env)) {
      continue;
    }
    const nflSeasonYear = greatestYearByLeague.get(membership.leagueId);
    if (nflSeasonYear == null) {
      continue;
    }
    data.push({ leagueMembershipId: membership.id, nflSeasonYear });
  }
  if (data.length === 0) {
    return;
  }

  await db.seasonParticipation.createMany({ data, skipDuplicates: true });
}
