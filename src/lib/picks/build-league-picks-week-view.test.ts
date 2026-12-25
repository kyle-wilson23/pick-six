import { LeagueMembershipRole } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueUser = vi.hoisted(() => vi.fn());
const findUniqueMembership = vi.hoisted(() => vi.fn());
const findFirstSeason = vi.hoisted(() => vi.fn());
const findUniqueSeason = vi.hoisted(() => vi.fn());
const findUniqueLeague = vi.hoisted(() => vi.fn());
const findUniqueParticipation = vi.hoisted(() => vi.fn());
const resolveGamesForLeague = vi.hoisted(() => vi.fn());
const resolveGamesForLeagueWithTeams = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: findUniqueUser },
    leagueMembership: { findUnique: findUniqueMembership },
    season: { findFirst: findFirstSeason, findUnique: findUniqueSeason },
    seasonParticipation: { findUnique: findUniqueParticipation },
    league: { findUnique: findUniqueLeague },
  },
}));
vi.mock("@/lib/nfl/resolve-games-for-league", () => ({
  resolveGamesForLeague,
  resolveGamesForLeagueWithTeams,
}));

import { buildLeaguePicksWeekView } from "./build-league-picks-week-view";

describe("buildLeaguePicksWeekView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findUniqueUser.mockResolvedValue({ email: "alex@example.com" });
    findUniqueMembership.mockResolvedValue({
      id: "mem-1",
      role: LeagueMembershipRole.MEMBER,
      userId: "user-1",
      leagueId: "lg-1",
    });
    findFirstSeason.mockResolvedValue({ nflSeasonYear: 2026 });
    findUniqueSeason.mockResolvedValue({
      id: "season-1",
      nflSeasonYear: 2026,
      firstCompetitionWeek: 1,
      preSeasonInitializedAt: null,
      simulatedCurrentWeek: null,
    });
    findUniqueLeague.mockResolvedValue({ isTestLeague: false });
    resolveGamesForLeague.mockResolvedValue([]);
    resolveGamesForLeagueWithTeams.mockResolvedValue([]);
  });

  it("404s a returning member with no current-season participation", async () => {
    findUniqueParticipation.mockResolvedValue(null);

    await expect(
      buildLeaguePicksWeekView({
        leagueId: "lg-1",
        sessionUserId: "user-1",
        explicitWeekNumber: 1,
      }),
    ).resolves.toEqual({
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "League not found",
    });
  });

  it("does not 404 an accepted member with current-season participation", async () => {
    findUniqueParticipation.mockResolvedValue({ id: "sp-1" });

    const outcome = await buildLeaguePicksWeekView({
      leagueId: "lg-1",
      sessionUserId: "user-1",
      explicitWeekNumber: 1,
    });

    expect(outcome).toMatchObject({ ok: false, status: 400, code: "GAMES_NOT_LOADED" });
    expect(findUniqueParticipation).toHaveBeenCalled();
  });

  it("lets a superuser skip the current-season participation check", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    findUniqueUser.mockResolvedValue({ email: "ops@example.com" });
    findUniqueMembership.mockResolvedValue(null);
    findUniqueParticipation.mockResolvedValue(null);

    const outcome = await buildLeaguePicksWeekView({
      leagueId: "lg-1",
      sessionUserId: "user-ops",
      explicitWeekNumber: 1,
    });

    expect(outcome).toMatchObject({ ok: false, status: 400, code: "GAMES_NOT_LOADED" });
    expect(findUniqueParticipation).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
