import { PickOutcome, type PrismaClient } from "@prisma/client";

import type {
  PersonalPickHistory,
  PickHistoryEntry,
} from "@/lib/scoring/get-personal-pick-history";

type BookHistoryDb = Pick<PrismaClient, "bookRow">;

const EMPTY: PersonalPickHistory = {
  entries: [],
  totalPoints: 0,
  wins: 0,
  losses: 0,
  ties: 0,
};

/**
 * This membership's book rows for a year with no `Season` row, mapped into `PersonalPickHistory`.
 */
export async function getPersonalBookPickHistory(
  prisma: BookHistoryDb,
  opts: { leagueId: string; nflSeasonYear: number; membershipId: string },
): Promise<PersonalPickHistory> {
  const rows = await prisma.bookRow.findMany({
    where: {
      nflSeasonYear: opts.nflSeasonYear,
      leaguePerson: {
        leagueId: opts.leagueId,
        leagueMembershipId: opts.membershipId,
      },
    },
    select: {
      weekNumber: true,
      outcome: true,
      points: true,
      team: { select: { abbreviation: true, name: true } },
    },
    orderBy: { weekNumber: "asc" },
  });

  if (rows.length === 0) {
    return { ...EMPTY };
  }

  const entries: PickHistoryEntry[] = rows.map((row) => ({
    nflWeekNumber: row.weekNumber,
    teamAbbreviation: row.team?.abbreviation ?? null,
    teamName: row.team?.name ?? null,
    antiJailedBonus: false,
    outcome: row.outcome,
    pointsEarned: row.points,
  }));

  let totalPoints = 0;
  let wins = 0;
  let losses = 0;
  let ties = 0;
  for (const row of rows) {
    totalPoints += row.points;
    if (row.outcome === PickOutcome.WIN) wins += 1;
    else if (row.outcome === PickOutcome.LOSS) losses += 1;
    else if (row.outcome === PickOutcome.TIE) ties += 1;
  }

  return { entries, totalPoints, wins, losses, ties };
}
