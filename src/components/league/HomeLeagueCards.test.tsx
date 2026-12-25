// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { LeagueMembershipRole } from "@prisma/client";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PAST_ONLY_JOINED_LEAGUE_COPY } from "@/lib/league/describe-season-for-participant";
import { createAppTheme } from "@/theme/create-app-theme";

import { HomeJoinedLeaguesCard } from "./HomeLeagueCards";

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("HomeJoinedLeaguesCard", () => {
  it("does not describe the new season as joined for a past-only returner", () => {
    render(
      <ThemeProvider theme={theme}>
        <HomeJoinedLeaguesCard
          nflSeasonYear={2026}
          rows={[
            {
              league: {
                id: "lg-1",
                name: "Sunday League",
                isTestLeague: false,
                createdAt: new Date("2026-01-01T00:00:00.000Z"),
              },
              role: LeagueMembershipRole.MEMBER,
              lastVisitedAt: null,
              inCurrentSeason: false,
              season: {
                id: "season-1",
                nflSeasonYear: 2026,
                firstCompetitionWeek: 1,
                firstCompetitionWeekLockedAt: null,
                preSeasonInitializedAt: null,
                updatedAt: new Date("2026-01-01T00:00:00.000Z"),
              },
            },
          ]}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(PAST_ONLY_JOINED_LEAGUE_COPY)).toBeTruthy();
    expect(screen.queryByText(/Current season: 2026/)).toBeNull();
  });
});
