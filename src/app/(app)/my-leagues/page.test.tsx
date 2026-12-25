// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { LeagueMembershipRole } from "@prisma/client";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { PAST_ONLY_JOINED_LEAGUE_COPY } from "@/lib/league/describe-season-for-participant";
import { createAppTheme } from "@/theme/create-app-theme";

import MyLeaguesPage from "./page";

const auth = vi.hoisted(() => vi.fn());
const listJoinedLeaguesWithCurrentSeason = vi.hoisted(() => vi.fn());
const getCurrentNflSeasonYear = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/list-joined-leagues", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/list-joined-leagues")>(
    "@/lib/league/list-joined-leagues",
  );
  return { ...mod, listJoinedLeaguesWithCurrentSeason };
});
vi.mock("@/lib/league/nfl-season", () => ({ getCurrentNflSeasonYear }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children?: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("MyLeaguesPage", () => {
  it("shows the not-joined copy for a past-only card and not the current-season line", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    getCurrentNflSeasonYear.mockReturnValue(2026);
    listJoinedLeaguesWithCurrentSeason.mockResolvedValue([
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
    ]);

    const page = await MyLeaguesPage();
    render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);

    expect(screen.getByText(PAST_ONLY_JOINED_LEAGUE_COPY)).toBeTruthy();
    expect(screen.queryByText(/Current season: 2026/)).toBeNull();
  });
});
