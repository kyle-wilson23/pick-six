import type { PickOutcome, PrismaClient } from "@prisma/client";

import { userDisplayName } from "@/lib/user-display-name";

import type { StandingsEntry } from "./get-league-standings";

const BLANK_PERSON_LABEL = "Player";

type BookYearDb = Pick<PrismaClient, "bookRow">;

type BookPersonAggregate = {
  membershipId: string;
  displayName: string;
  imageUrl: string | null;
  totalPoints: number;
  wins: number;
  losses: number;
  ties: number;
};

function bookPersonDisplayName(person: {
  displayName: string | null;
  membership: {
    user: { name: string | null; email: string };
  } | null;
}): string {
  if (person.membership) {
    return userDisplayName(person.membership.user);
  }
  const label = person.displayName?.trim() ?? "";
  return label.length > 0 ? label : BLANK_PERSON_LABEL;
}

function applyOutcome(entry: BookPersonAggregate, outcome: PickOutcome, points: number) {
  entry.totalPoints += points;
  if (outcome === "WIN") entry.wins += 1;
  else if (outcome === "LOSS") entry.losses += 1;
  else entry.ties += 1;
}

function rankStandings(unsorted: Omit<StandingsEntry, "rank">[]): StandingsEntry[] {
  unsorted.sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.displayName.localeCompare(b.displayName);
  });

  const result: StandingsEntry[] = [];
  for (let i = 0; i < unsorted.length; i++) {
    const rank =
      i > 0 && unsorted[i].totalPoints === unsorted[i - 1].totalPoints
        ? result[i - 1].rank
        : i + 1;
    result.push({ ...unsorted[i], rank });
  }
  return result;
}

/**
 * Book-year standings: persons who have a `BookRow` that year. `missedWeeks` is 0.
 */
export async function getBookYearStandings(
  prisma: BookYearDb,
  opts: { leagueId: string; nflSeasonYear: number },
): Promise<StandingsEntry[]> {
  const rows = await prisma.bookRow.findMany({
    where: {
      nflSeasonYear: opts.nflSeasonYear,
      leaguePerson: { leagueId: opts.leagueId },
    },
    select: {
      outcome: true,
      points: true,
      leaguePerson: {
        select: {
          id: true,
          displayName: true,
          membership: {
            select: {
              id: true,
              user: { select: { name: true, email: true, image: true } },
            },
          },
        },
      },
    },
  });

  const byPerson = new Map<string, BookPersonAggregate>();
  for (const row of rows) {
    const person = row.leaguePerson;
    const existing = byPerson.get(person.id);
    if (existing) {
      applyOutcome(existing, row.outcome, row.points);
      continue;
    }
    const entry: BookPersonAggregate = {
      membershipId: person.membership?.id ?? person.id,
      displayName: bookPersonDisplayName(person),
      imageUrl: person.membership?.user.image ?? null,
      totalPoints: 0,
      wins: 0,
      losses: 0,
      ties: 0,
    };
    applyOutcome(entry, row.outcome, row.points);
    byPerson.set(person.id, entry);
  }

  return rankStandings(
    [...byPerson.values()].map((entry) => ({
      ...entry,
      missedWeeks: 0,
    })),
  );
}
