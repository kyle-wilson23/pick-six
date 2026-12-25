// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import LeagueStandingsPage from "./page";

const auth = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());
const getLeagueAccess = vi.hoisted(() => vi.fn());
const getLeagueStandings = vi.hoisted(() => vi.fn());
const getBookYearStandings = vi.hoisted(() => vi.fn());
const seasonFindFirst = vi.hoisted(() => vi.fn());
const participationFindMany = vi.hoisted(() => vi.fn());
const bookRowFindMany = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/get-league-access", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/get-league-access")>(
    "@/lib/league/get-league-access",
  );
  return { ...mod, getLeagueAccess };
});
vi.mock("@/lib/scoring/get-league-standings", () => ({ getLeagueStandings }));
vi.mock("@/lib/scoring/get-book-year-standings", () => ({ getBookYearStandings }));
vi.mock("@/lib/db", () => ({
  prisma: {
    season: { findFirst: seasonFindFirst },
    seasonParticipation: { findMany: participationFindMany },
    bookRow: { findMany: bookRowFindMany },
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push }),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");
const LEAGUE_ID = "lg-1";

const currentStandings = [
  {
    membershipId: "mem-1",
    displayName: "Alex Rivera",
    imageUrl: null,
    totalPoints: 4,
    wins: 4,
    losses: 1,
    ties: 0,
    missedWeeks: 0,
    rank: 1,
  },
];

function leagueAccess(extras?: {
  membership?: null;
  isSuperuser?: boolean;
  hasCurrentSeasonParticipation?: boolean;
}) {
  const membership =
    extras?.membership === null
      ? null
      : {
          id: "mem-1",
          role: "MEMBER" as const,
          userId: "user-1",
          leagueId: LEAGUE_ID,
        };
  return {
    membership,
    league: {
      id: LEAGUE_ID,
      name: "Sunday League",
      isTestLeague: false,
      commentaryEnabled: false,
      commentaryDebug: false,
      commentaryWeeklyCeilingUsd: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    isSuperuser: extras?.isSuperuser ?? false,
    isAdmin: extras?.isSuperuser ?? false,
    isParticipant: membership != null,
    hasCurrentSeasonParticipation:
      extras?.hasCurrentSeasonParticipation ?? (membership != null || extras?.isSuperuser === true),
  };
}

function setup(args?: {
  membership?: null;
  isSuperuser?: boolean;
  hasCurrentSeasonParticipation?: boolean;
  participationYears?: number[];
  bookYears?: number[];
  seasonYears?: number[];
}) {
  auth.mockResolvedValue({ user: { id: "user-1" } });
  getLeagueAccess.mockResolvedValue(
    leagueAccess({
      membership: args?.membership,
      isSuperuser: args?.isSuperuser,
      hasCurrentSeasonParticipation: args?.hasCurrentSeasonParticipation,
    }),
  );
  const seasonYears = args?.seasonYears ?? [2024, 2026];
  seasonFindFirst.mockImplementation(
    async (query: {
      where?: { leagueId?: string; nflSeasonYear?: number };
      orderBy?: { nflSeasonYear?: "desc" };
    }) => {
      if (query.orderBy?.nflSeasonYear === "desc") {
        const latest = [...seasonYears].sort((a, b) => b - a)[0];
        return latest == null ? null : { nflSeasonYear: latest };
      }
      const year = query.where?.nflSeasonYear;
      return year != null && seasonYears.includes(year) ? { id: `season-${year}` } : null;
    },
  );
  participationFindMany.mockResolvedValue(
    (args?.participationYears ?? [2026, 2024]).map((nflSeasonYear) => ({ nflSeasonYear })),
  );
  bookRowFindMany.mockResolvedValue(
    (args?.bookYears ?? [2023]).map((nflSeasonYear) => ({ nflSeasonYear })),
  );
  getLeagueStandings.mockResolvedValue(currentStandings);
  getBookYearStandings.mockResolvedValue([
    {
      membershipId: "person-1",
      displayName: "Casey",
      imageUrl: null,
      totalPoints: 2,
      wins: 2,
      losses: 3,
      ties: 0,
      missedWeeks: 0,
      rank: 1,
    },
  ]);
}

async function renderStandings(seasonYear?: string) {
  const page = await LeagueStandingsPage({
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
    searchParams: Promise.resolve(seasonYear == null ? {} : { seasonYear }),
  });
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe("LeagueStandingsPage", () => {
  beforeEach(() => {
    setup();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the current season year when seasonYear is missing", async () => {
    await renderStandings();

    expect(screen.getByRole("heading", { level: 1, name: "Standings" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
    });
    expect(getBookYearStandings).not.toHaveBeenCalled();
    expect(screen.getAllByText("Alex Rivera").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 2, name: "Biggest Loser" })).toBeTruthy();
  });

  it("loads pick standings for an earlier participation year", async () => {
    getLeagueStandings.mockResolvedValue([
      {
        ...currentStandings[0],
        displayName: "Earlier Year",
        totalPoints: 1,
        wins: 1,
        losses: 2,
      },
    ]);

    await renderStandings("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
    });
    expect(getBookYearStandings).not.toHaveBeenCalled();
    expect(screen.getAllByText("Earlier Year").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 2, name: "Biggest Loser" })).toBeTruthy();
  });

  it("loads book standings for a year with no Season row", async () => {
    await renderStandings("2023");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2023");
    expect(getBookYearStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2023,
    });
    expect(getLeagueStandings).not.toHaveBeenCalled();
    expect(screen.getAllByText("Casey").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 2, name: "Biggest Loser" })).toBeTruthy();
  });

  it("falls back to the current year when seasonYear is unlisted", async () => {
    await renderStandings("2025");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
    });
  });

  it("keeps an empty year in the control and uses the existing empty copy", async () => {
    getLeagueStandings.mockResolvedValue([]);

    await renderStandings("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(screen.getByText("Standings will appear after Week 1 results")).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2, name: "Biggest Loser" })).toBeNull();
  });

  it("lists only the current year for a superuser with no membership", async () => {
    setup({ membership: null, isSuperuser: true, participationYears: [], bookYears: [] });

    await renderStandings();

    const select = screen.getByRole("combobox", { name: "Season" });
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2024" })).toBeNull();
    expect(participationFindMany).not.toHaveBeenCalled();
  });

  it("lists participation and book years and omits a year the member was not in", async () => {
    await renderStandings();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2023" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2025" })).toBeNull();
  });

  it("does not read weekly commentary", async () => {
    await renderStandings();

    expect(screen.queryByText(/commentary/i)).toBeNull();
    expect(getLeagueStandings).toHaveBeenCalled();
  });

  it("404s when league access is missing", async () => {
    getLeagueAccess.mockResolvedValue(null);

    await expect(renderStandings()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("uses the league's greatest Season year when it is not the clock year", async () => {
    setup({ seasonYears: [2023, 2025], participationYears: [2025], bookYears: [] });

    await renderStandings();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2025");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2025,
    });
  });

  it("lists the current year even when participation is only an earlier year", async () => {
    setup({ participationYears: [2024], bookYears: [] });

    await renderStandings();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
  });

  it("404s when the league has no Season row", async () => {
    setup({ seasonYears: [] });

    await expect(renderStandings()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("defaults a returning member to their most recent listed year and omits the new season", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderStandings();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
    });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).queryByRole("option", { name: "2026" })).toBeNull();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2023" })).toBeTruthy();
  });

  it("shows a returning member the listed year they chose", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderStandings("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
    });
  });

  it("404s a past-only member when the review year list is empty", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [],
      bookYears: [],
    });

    await expect(renderStandings()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("falls a returning member back from the new season or an unlisted year", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [],
    });

    await renderStandings("2026");
    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");

    cleanup();
    await renderStandings("2025");
    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeagueStandings).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
    });
  });
});
