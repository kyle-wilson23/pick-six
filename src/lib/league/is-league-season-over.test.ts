import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { isLeagueSeasonOver } from "./is-league-season-over";

describe("isLeagueSeasonOver", () => {
  it("is not over when a production week 18 is still open", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: null },
        isTestLeague: false,
        games: [{ weekNumber: 18, status: "SCHEDULED" }],
      }),
    ).toBe(false);
  });

  it("is over when production week 18 is finalized and still a competition week", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 18, simulationWeekCount: null },
        isTestLeague: false,
        games: [{ weekNumber: 18, status: "FINAL" }],
      }),
    ).toBe(true);
  });

  it("is not over for a short test season while week 4 is open, even if week 18 is finalized", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: 4 },
        isTestLeague: true,
        games: [
          { weekNumber: 4, status: "SCHEDULED" },
          { weekNumber: 18, status: "FINAL" },
        ],
      }),
    ).toBe(false);
  });

  it("is over for a short test season when week 4 is finalized", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: 4 },
        isTestLeague: true,
        games: [
          { weekNumber: 4, status: "FINAL" },
          { weekNumber: 18, status: "SCHEDULED" },
        ],
      }),
    ).toBe(true);
  });

  it("treats week 18 as the final week when a test league has no simulationWeekCount", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: null },
        isTestLeague: true,
        games: [{ weekNumber: 18, status: "SCHEDULED" }],
      }),
    ).toBe(false);
  });

  it("is not over when the game list is empty", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: null },
        isTestLeague: false,
        games: [],
      }),
    ).toBe(false);
  });

  it("is not over when there is no season", () => {
    expect(
      isLeagueSeasonOver({
        season: null,
        isTestLeague: false,
        games: [{ weekNumber: 18, status: "FINAL" }],
      }),
    ).toBe(false);
  });

  it("is not over when the final week is before firstCompetitionWeek, even if that week is final", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 5, simulationWeekCount: 4 },
        isTestLeague: true,
        games: [{ weekNumber: 4, status: "FINAL" }],
      }),
    ).toBe(false);
  });

  it("uses week 18 for a league that is not a test league, even when simulationWeekCount is set", () => {
    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: 4 },
        isTestLeague: false,
        games: [
          { weekNumber: 4, status: "FINAL" },
          { weekNumber: 18, status: "SCHEDULED" },
        ],
      }),
    ).toBe(false);

    expect(
      isLeagueSeasonOver({
        season: { firstCompetitionWeek: 1, simulationWeekCount: 4 },
        isTestLeague: false,
        games: [{ weekNumber: 18, status: "FINAL" }],
      }),
    ).toBe(true);
  });

  it("does not mention getCurrentNflSeasonYear", () => {
    const source = readFileSync(
      join(process.cwd(), "src/lib/league/is-league-season-over.ts"),
      "utf8",
    );
    expect(source).not.toContain("getCurrentNflSeasonYear");
  });
});
