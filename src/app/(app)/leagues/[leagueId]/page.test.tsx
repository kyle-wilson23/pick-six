// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import LeagueHomePage from "./page";

const auth = vi.hoisted(() => vi.fn());
const getLeagueAccess = vi.hoisted(() => vi.fn());
const listLeagueRoster = vi.hoisted(() => vi.fn());
const resolveGamesForLeague = vi.hoisted(() => vi.fn());
const findUnique = vi.hoisted(() => vi.fn());
const findFirst = vi.hoisted(() => vi.fn());
const getCurrentNflSeasonYear = vi.hoisted(() => vi.fn());
const findUniqueMembership = vi.hoisted(() => vi.fn());
const findUniqueUser = vi.hoisted(() => vi.fn());
const findUniqueParticipation = vi.hoisted(() => vi.fn());
const findManyParticipations = vi.hoisted(() => vi.fn());
const findUniqueLeague = vi.hoisted(() => vi.fn());
const actualLoaders = vi.hoisted(() => ({
  loadLeagueAccess: null as ((userId: string, leagueId: string) => Promise<unknown>) | null,
  listLeagueRoster: null as ((leagueId: string) => Promise<unknown>) | null,
}));

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/get-league-access", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/get-league-access")>(
    "@/lib/league/get-league-access",
  );
  actualLoaders.loadLeagueAccess = mod.loadLeagueAccess;
  return { ...mod, getLeagueAccess };
});
vi.mock("@/lib/league/list-league-roster", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/list-league-roster")>(
    "@/lib/league/list-league-roster",
  );
  actualLoaders.listLeagueRoster = mod.listLeagueRoster;
  return { ...mod, listLeagueRoster };
});
vi.mock("@/lib/nfl/resolve-games-for-league", () => ({ resolveGamesForLeague }));
vi.mock("@/lib/league/nfl-season", () => ({ getCurrentNflSeasonYear }));
vi.mock("@/lib/db", () => ({
  prisma: {
    season: {
      findUnique,
      findFirst,
    },
    leagueMembership: { findUnique: findUniqueMembership },
    user: { findUnique: findUniqueUser },
    seasonParticipation: {
      findUnique: findUniqueParticipation,
      findMany: findManyParticipations,
    },
    league: { findUnique: findUniqueLeague },
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");
const LEAGUE_ID = "lg-1";

const roster = [
  {
    membershipId: "mem-2",
    userId: "user-2",
    role: "MEMBER" as const,
    displayName: "Alex Rivera",
    imageUrl: null,
    user: { name: "Alex Rivera", email: "alex@example.com" },
  },
];

function leagueAccess(
  isAdmin: boolean,
  extras?: { isSuperuser?: boolean; membership?: null; isTestLeague?: boolean },
) {
  const membership =
    extras?.membership === null
      ? null
      : {
          id: "mem-1",
          role: isAdmin ? ("ADMIN" as const) : ("MEMBER" as const),
          userId: "user-1",
          leagueId: LEAGUE_ID,
        };
  return {
    membership,
    league: {
      id: LEAGUE_ID,
      name: "Sunday League",
      isTestLeague: extras?.isTestLeague ?? false,
      commentaryEnabled: false,
      commentaryDebug: false,
      commentaryWeeklyCeilingUsd: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    isSuperuser: extras?.isSuperuser ?? false,
    isAdmin,
    isParticipant: membership != null && !isAdmin,
  };
}

function setup(args: {
  isAdmin: boolean;
  latestYear: number | null;
  /** Year whose week 18 is FINAL. Any other requested year stays open. Ignored when `games` is set. */
  finalizedYear: number | null;
  access?: { isSuperuser?: boolean; membership?: null; isTestLeague?: boolean };
  simulationWeekCount?: number | null;
  games?: Array<{ weekNumber: number; status: "FINAL" | "SCHEDULED" }>;
}) {
  auth.mockResolvedValue({ user: { id: "user-1" } });
  getLeagueAccess.mockResolvedValue(leagueAccess(args.isAdmin, args.access));
  listLeagueRoster.mockResolvedValue(roster);
  getCurrentNflSeasonYear.mockReturnValue(2025);
  findUnique.mockResolvedValue({
    id: "season-2025",
    nflSeasonYear: 2025,
    firstCompetitionWeek: 1,
    firstCompetitionWeekLockedAt: null,
    preSeasonInitializedAt: new Date("2025-08-01T00:00:00.000Z"),
    updatedAt: new Date("2025-08-01T00:00:00.000Z"),
  });
  findFirst.mockResolvedValue(
    args.latestYear == null
      ? null
      : {
          nflSeasonYear: args.latestYear,
          firstCompetitionWeek: 1,
          simulationWeekCount: args.simulationWeekCount ?? null,
        },
  );
  resolveGamesForLeague.mockImplementation(async (_db: unknown, params: { nflSeasonYear: number }) => {
    if (args.games) return args.games;
    return [
      {
        weekNumber: 18,
        status: params.nflSeasonYear === args.finalizedYear ? "FINAL" : "SCHEDULED",
      },
    ];
  });
}

function expectFollows(earlier: Node, later: Node) {
  expect(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

function expectShortcutEmphasis(kind: "contained" | "outlined") {
  for (const name of ["Picks", "Standings", "Results"]) {
    const link = screen.getByRole("link", { name });
    expect(link.className).toContain("MuiButton-colorPrimary");
    expect(link.className).not.toContain("MuiButton-colorSecondary");
    if (kind === "contained") {
      expect(link.className).toContain("MuiButton-contained");
      expect(link.className).not.toContain("MuiButton-outlined");
    } else {
      expect(link.className).toContain("MuiButton-outlined");
      expect(link.className).not.toContain("MuiButton-contained");
    }
  }
}

async function renderHome() {
  const page = await LeagueHomePage({
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
  });
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe("LeagueHomePage off-season banner", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("shows the title and roster without a banner for a member when the season is over", async () => {
    setup({ isAdmin: false, latestYear: 2026, finalizedYear: 2026 });

    await renderHome();

    expect(screen.getByRole("heading", { level: 1, name: "Sunday League" })).toBeTruthy();
    expect(screen.getByText("Alex Rivera")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Off-season" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Renew league" })).toBeNull();
    expectShortcutEmphasis("contained");
  });

  it("hides the banner when the greatest season is still open, even if the calendar-year season is over", async () => {
    setup({ isAdmin: true, latestYear: 2026, finalizedYear: 2025 });

    await renderHome();

    expect(screen.queryByRole("region", { name: "Off-season" })).toBeNull();
    expect(screen.getByText(/Current season: 2025/)).toBeTruthy();
    expect(resolveGamesForLeague).toHaveBeenCalledTimes(1);
    expect(resolveGamesForLeague).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      isTestLeague: false,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { leagueId_nflSeasonYear: { leagueId: LEAGUE_ID, nflSeasonYear: 2025 } },
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { leagueId: LEAGUE_ID },
        orderBy: { nflSeasonYear: "desc" },
      }),
    );
    expectShortcutEmphasis("contained");
  });

  it("shows the banner and outlined primary shortcuts when the greatest season is over", async () => {
    setup({ isAdmin: true, latestYear: 2026, finalizedYear: 2026 });

    await renderHome();

    const title = screen.getByRole("heading", { level: 1, name: "Sunday League" });
    const offSeason = screen.getByRole("region", { name: "Off-season" });
    const hub = screen.getByRole("region", { name: "League hub" });
    expectFollows(title, offSeason);
    expectFollows(offSeason, hub);
    const live = screen.getByText("Off-season. Renew league.");
    expect(live.getAttribute("aria-live")).toBe("polite");
    const renew = screen.getByRole("button", { name: "Renew league" });
    expect(renew.getAttribute("type")).toBe("button");
    expect(getComputedStyle(renew).backgroundColor).toBe("rgb(255, 215, 0)");
    expect(getComputedStyle(renew).color).toBe("rgb(0, 0, 0)");
    expect(screen.getByText(/Current season: 2025/)).toBeTruthy();
    expect(resolveGamesForLeague).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      isTestLeague: false,
    });
    expectShortcutEmphasis("outlined");
  });

  it("does not load games when the league has no season", async () => {
    setup({ isAdmin: true, latestYear: null, finalizedYear: null });

    await renderHome();

    expect(resolveGamesForLeague).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Renew league" })).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Sunday League" })).toBeTruthy();
    expectShortcutEmphasis("contained");
  });

  it("opens the confirm dialog without sending mail, and Cancel or Escape returns to the banner", async () => {
    setup({ isAdmin: true, latestYear: 2026, finalizedYear: 2026 });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderHome();

    const bannerButton = screen.getByRole("button", { name: "Renew league" });
    bannerButton.focus();
    fireEvent.click(bannerButton);

    const dialog = screen.getByRole("dialog", { name: "Renew league" });
    expect(dialog.id).toBe("renew-confirm");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(
      within(dialog).getByText(
        "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once.",
      ),
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    const confirm = within(dialog).getByRole("button", { name: "Renew league" });
    expect(confirm.className).toContain("MuiButton-contained");
    expect(confirm.className).toContain("MuiButton-colorPrimary");
    expect(getComputedStyle(confirm).backgroundColor).not.toBe("rgb(255, 215, 0)");
    fireEvent.click(confirm);
    expect(screen.getByRole("dialog", { name: "Renew league" })).toBeTruthy();
    expect(screen.queryByText("League renewed. Invitations sent.")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.activeElement).toBe(bannerButton);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(bannerButton);
    const reopened = screen.getByRole("dialog", { name: "Renew league" });
    fireEvent.keyDown(reopened, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.activeElement).toBe(bannerButton);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the banner for a superuser who has no membership", async () => {
    setup({
      isAdmin: true,
      latestYear: 2026,
      finalizedYear: 2026,
      access: { isSuperuser: true, membership: null },
    });

    await renderHome();

    expect(screen.getByRole("region", { name: "Off-season" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renew league" })).toBeTruthy();
  });

  it("shows the banner for a short test season when week 4 is finalized and week 18 is not", async () => {
    setup({
      isAdmin: true,
      latestYear: 2026,
      finalizedYear: null,
      access: { isTestLeague: true },
      simulationWeekCount: 4,
      games: [
        { weekNumber: 4, status: "FINAL" },
        { weekNumber: 18, status: "SCHEDULED" },
      ],
    });

    await renderHome();

    const rehearsal = screen.getByText("Test / rehearsal league");
    const offSeason = screen.getByRole("region", { name: "Off-season" });
    expectFollows(rehearsal, offSeason);
    expect(resolveGamesForLeague).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      isTestLeague: true,
    });
  });

  it("hides the banner for a short test season while week 4 is open, even if week 18 is finalized", async () => {
    setup({
      isAdmin: true,
      latestYear: 2026,
      finalizedYear: null,
      access: { isTestLeague: true },
      simulationWeekCount: 4,
      games: [
        { weekNumber: 4, status: "SCHEDULED" },
        { weekNumber: 18, status: "FINAL" },
      ],
    });

    await renderHome();

    expect(screen.queryByRole("region", { name: "Off-season" })).toBeNull();
    expect(screen.getByText("Test / rehearsal league")).toBeTruthy();
    expect(resolveGamesForLeague).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      isTestLeague: true,
    });
  });
});

const leagueRow = {
  id: LEAGUE_ID,
  name: "Sunday League",
  isTestLeague: false,
  commentaryEnabled: false,
  commentaryDebug: false,
  commentaryWeeklyCeilingUsd: 0,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

function participationRow(args: {
  membershipId: string;
  userId: string;
  role: "ADMIN" | "MEMBER";
  name: string;
  email: string;
  year?: number;
}) {
  return {
    nflSeasonYear: args.year ?? 2025,
    membership: {
      id: args.membershipId,
      leagueId: LEAGUE_ID,
      role: args.role,
      user: { id: args.userId, name: args.name, email: args.email, image: null },
    },
  };
}

describe("LeagueHomePage season participation", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  function useRealLoaders(rows: ReturnType<typeof participationRow>[]) {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    getCurrentNflSeasonYear.mockReturnValue(2025);
    findUnique.mockResolvedValue({
      id: "season-2025",
      nflSeasonYear: 2025,
      firstCompetitionWeek: 1,
      firstCompetitionWeekLockedAt: null,
      preSeasonInitializedAt: new Date("2025-08-01T00:00:00.000Z"),
      updatedAt: new Date("2025-08-01T00:00:00.000Z"),
    });
    findFirst.mockResolvedValue({
      nflSeasonYear: 2025,
      firstCompetitionWeek: 1,
      simulationWeekCount: null,
    });
    findUniqueLeague.mockResolvedValue(leagueRow);
    findManyParticipations.mockImplementation(
      async (args: {
        where: {
          nflSeasonYear: number;
          membership: { leagueId: string; user?: { email: { not: string } } };
        };
      }) => {
        const excluded = args.where.membership.user?.email.not;
        return rows.filter((row) => {
          if (row.nflSeasonYear !== args.where.nflSeasonYear) return false;
          if (row.membership.leagueId !== args.where.membership.leagueId) return false;
          if (excluded && row.membership.user.email === excluded) return false;
          return true;
        });
      },
    );
    findUniqueParticipation.mockImplementation(
      async (args: {
        where: { leagueMembershipId_nflSeasonYear: { leagueMembershipId: string; nflSeasonYear: number } };
      }) => {
        const key = args.where.leagueMembershipId_nflSeasonYear;
        if (key.leagueMembershipId === "mem-alex" && key.nflSeasonYear === 2025) {
          return { id: "sp-alex" };
        }
        return null;
      },
    );
    resolveGamesForLeague.mockResolvedValue([{ weekNumber: 18, status: "SCHEDULED" }]);
    getLeagueAccess.mockImplementation((userId: string, leagueId: string) => {
      if (!actualLoaders.loadLeagueAccess) {
        throw new Error("loadLeagueAccess was not loaded");
      }
      return actualLoaders.loadLeagueAccess(userId, leagueId);
    });
    listLeagueRoster.mockImplementation((leagueId: string) => {
      if (!actualLoaders.listLeagueRoster) {
        throw new Error("listLeagueRoster was not loaded");
      }
      return actualLoaders.listLeagueRoster(leagueId);
    });
  }

  it("shows the title and the member's name under Roster when they have a current-year row", async () => {
    useRealLoaders([
      participationRow({
        membershipId: "mem-alex",
        userId: "user-alex",
        role: "MEMBER",
        name: "Alex Rivera",
        email: "alex@example.com",
      }),
    ]);
    auth.mockResolvedValue({ user: { id: "user-alex" } });
    findUniqueMembership.mockResolvedValue({
      id: "mem-alex",
      role: "MEMBER",
      userId: "user-alex",
      leagueId: LEAGUE_ID,
      league: leagueRow,
    });
    findUniqueUser.mockResolvedValue({ email: "alex@example.com" });

    await renderHome();

    const roster = screen.getByRole("heading", { name: "Roster" });
    const name = screen.getByText("Alex Rivera");
    expect(screen.getByRole("heading", { level: 1, name: "Sunday League" })).toBeTruthy();
    expect(roster.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("throws not found for a member with no current-year row", async () => {
    useRealLoaders([]);
    auth.mockResolvedValue({ user: { id: "user-alex" } });
    findUniqueMembership.mockResolvedValue({
      id: "mem-alex",
      role: "MEMBER",
      userId: "user-alex",
      leagueId: LEAGUE_ID,
      league: leagueRow,
    });
    findUniqueUser.mockResolvedValue({ email: "alex@example.com" });
    findUniqueParticipation.mockResolvedValue(null);

    await expect(renderHome()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("shows the title for a superuser with no participation row and leaves them off the Roster", async () => {
    useRealLoaders([
      participationRow({
        membershipId: "mem-alex",
        userId: "user-alex",
        role: "MEMBER",
        name: "Alex Rivera",
        email: "alex@example.com",
      }),
    ]);
    auth.mockResolvedValue({ user: { id: "user-ops" } });
    findUniqueMembership.mockResolvedValue(null);
    findUniqueUser.mockResolvedValue({ email: "ops@example.com" });
    findUniqueParticipation.mockResolvedValue(null);

    await renderHome();

    expect(screen.getByRole("heading", { level: 1, name: "Sunday League" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Roster" })).toBeTruthy();
    expect(screen.getByText("Alex Rivera")).toBeTruthy();
    expect(screen.queryByText("Ops User")).toBeNull();
    expect(screen.queryByText("ops@example.com")).toBeNull();
  });
});
