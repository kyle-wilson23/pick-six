import type { Prisma } from "@prisma/client";

/**
 * Upserts the membership's participation for the league's greatest season year.
 * No season means no row. A repeat hits the unique pair and does not throw.
 */
export async function upsertCurrentYearParticipation(
  tx: Prisma.TransactionClient,
  input: { leagueMembershipId: string; leagueId: string },
): Promise<void> {
  const season = await tx.season.findFirst({
    where: { leagueId: input.leagueId },
    orderBy: { nflSeasonYear: "desc" },
    select: { nflSeasonYear: true },
  });
  if (!season) {
    return;
  }

  await tx.seasonParticipation.upsert({
    where: {
      leagueMembershipId_nflSeasonYear: {
        leagueMembershipId: input.leagueMembershipId,
        nflSeasonYear: season.nflSeasonYear,
      },
    },
    create: {
      leagueMembershipId: input.leagueMembershipId,
      nflSeasonYear: season.nflSeasonYear,
    },
    update: {},
  });
}
