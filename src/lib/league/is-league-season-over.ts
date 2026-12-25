import type { NflGameStatus } from "@prisma/client";

import { NFL_REGULAR_SEASON_WEEK_MAX } from "@/lib/nfl/nfl-regular-season";
import { finalizedCompetitionWeekNumbers } from "@/lib/scoring/record-tally";

/**
 * The league's own final week is scored.
 * Test leagues with `simulationWeekCount` set end on that week; every other league ends on week 18.
 * A missing season or an empty slate is not over.
 */
export function isLeagueSeasonOver(args: {
  season: {
    firstCompetitionWeek: number;
    simulationWeekCount: number | null;
  } | null;
  isTestLeague: boolean;
  games: readonly { weekNumber: number; status: NflGameStatus }[];
}): boolean {
  const { season, isTestLeague, games } = args;
  if (season == null || games.length === 0) {
    return false;
  }

  const finalWeek =
    isTestLeague && season.simulationWeekCount != null
      ? season.simulationWeekCount
      : NFL_REGULAR_SEASON_WEEK_MAX;

  return finalizedCompetitionWeekNumbers(games, season.firstCompetitionWeek).includes(
    finalWeek,
  );
}
