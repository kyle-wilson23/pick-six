// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { Prisma } from "@prisma/client";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

const auth = vi.hoisted(() => vi.fn());
const getLeagueAccess = vi.hoisted(() => vi.fn());
const buildLeaguePicksWeekView = vi.hoisted(() => vi.fn());
const seasonFindUnique = vi.hoisted(() => vi.fn());
const buildSubmissionStatus = vi.hoisted(() => vi.fn());
const buildAdminOverrideData = vi.hoisted(() => vi.fn());
const getAuditLog = vi.hoisted(() => vi.fn());
const listLeagueRoster = vi.hoisted(() => vi.fn());
const getJailedVerification = vi.hoisted(() => vi.fn());
const getWeeklyEmailStatus = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/get-league-access", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/get-league-access")>(
    "@/lib/league/get-league-access",
  );
  return { ...mod, getLeagueAccess };
});
vi.mock("@/lib/picks/build-league-picks-week-view", () => ({ buildLeaguePicksWeekView }));
vi.mock("@/lib/admin/build-submission-status", () => ({ buildSubmissionStatus }));
vi.mock("@/lib/admin/build-admin-override-data", () => ({ buildAdminOverrideData }));
vi.mock("@/lib/admin/get-audit-log", () => ({ getAuditLog }));
vi.mock("@/lib/league/list-league-roster", () => ({ listLeagueRoster }));
vi.mock("@/lib/admin/get-jailed-verification", () => ({ getJailedVerification }));
vi.mock("@/lib/admin/get-weekly-email-status", () => ({
  getWeeklyEmailStatus,
  isTuesdayDigestComposerAvailable: () => false,
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    season: { findUnique: seasonFindUnique },
    commentaryRun: { findUnique: vi.fn() },
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children?: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

import LeagueAdminDashboardPage from "./admin/page";
import LeagueInvitesPage from "./invites/page";
import LeaguePicksPage from "./picks/page";
import LeagueRulesPage from "./rules/page";
import LeagueSettingsPage from "./settings/page";

const LEAGUE_ID = "lg-1";
const theme = createAppTheme("Arial, sans-serif", "dark");

function leagueAccess(args?: {
  isAdmin?: boolean;
  hasCurrentSeasonParticipation?: boolean;
}) {
  return {
    membership: {
      id: "mem-1",
      role: args?.isAdmin ? "ADMIN" : "MEMBER",
      userId: "user-1",
      leagueId: LEAGUE_ID,
    },
    league: {
      id: LEAGUE_ID,
      name: "Sunday League",
      isTestLeague: false,
      commentaryEnabled: false,
      commentaryDebug: false,
      commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    isSuperuser: false,
    isAdmin: args?.isAdmin ?? false,
    isParticipant: true,
    hasCurrentSeasonParticipation: args?.hasCurrentSeasonParticipation ?? false,
  };
}

function pastOnlyAccess(extras?: { isAdmin?: boolean }) {
  return leagueAccess({ isAdmin: extras?.isAdmin, hasCurrentSeasonParticipation: false });
}

async function renderPage(page: ReactNode) {
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe("past-only closed league pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.mockResolvedValue({ user: { id: "user-1" } });
    getLeagueAccess.mockResolvedValue(pastOnlyAccess());
    seasonFindUnique.mockResolvedValue({
      id: "season-1",
      nflSeasonYear: 2026,
      firstCompetitionWeek: 1,
      firstCompetitionWeekLockedAt: null,
      preSeasonInitializedAt: null,
      simulationWeekCount: null,
      simulatedCurrentWeek: null,
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    buildLeaguePicksWeekView.mockResolvedValue({
      ok: true,
      payload: {
        weekNumber: 1,
        isPreview: true,
        pickDeadlineUtc: null,
        jailedTeamId: null,
        matchups: [],
        teamsOnBye: [],
        currentPick: null,
        seasonPickedTeams: [],
      },
    });
    buildSubmissionStatus.mockResolvedValue({ weekNumber: null, participants: [] });
    buildAdminOverrideData.mockResolvedValue(null);
    getAuditLog.mockResolvedValue([]);
    listLeagueRoster.mockResolvedValue([]);
    getJailedVerification.mockResolvedValue(null);
    getWeeklyEmailStatus.mockResolvedValue(undefined);
  });

  it("404s Picks for a returning member who has not accepted", async () => {
    await expect(
      LeaguePicksPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("404s Rules for a returning member who has not accepted", async () => {
    await expect(
      LeagueRulesPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("404s Invites for a returning member who has not accepted", async () => {
    await expect(
      LeagueInvitesPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("404s Admin for a returning admin without current-season participation", async () => {
    getLeagueAccess.mockResolvedValue(pastOnlyAccess({ isAdmin: true }));
    await expect(
      LeagueAdminDashboardPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("404s Settings for a returning admin without current-season participation", async () => {
    getLeagueAccess.mockResolvedValue(pastOnlyAccess({ isAdmin: true }));
    await expect(
      LeagueSettingsPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("opens Picks for an accepted member", async () => {
    getLeagueAccess.mockResolvedValue(leagueAccess({ hasCurrentSeasonParticipation: true }));
    await renderPage(
      await LeaguePicksPage({
        params: Promise.resolve({ leagueId: LEAGUE_ID }),
        searchParams: Promise.resolve({}),
      }),
    );
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("opens Rules for an accepted member", async () => {
    getLeagueAccess.mockResolvedValue(leagueAccess({ hasCurrentSeasonParticipation: true }));
    await renderPage(await LeagueRulesPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }));
    expect(screen.getByRole("heading", { name: "League rules" })).toBeTruthy();
  });

  it("opens Invites for an accepted member", async () => {
    getLeagueAccess.mockResolvedValue(leagueAccess({ hasCurrentSeasonParticipation: true }));
    await renderPage(await LeagueInvitesPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }));
    expect(screen.getByRole("heading", { name: "Invite participants" })).toBeTruthy();
  });

  it("opens Admin for an accepted admin", async () => {
    getLeagueAccess.mockResolvedValue(
      leagueAccess({ isAdmin: true, hasCurrentSeasonParticipation: true }),
    );
    await renderPage(
      await LeagueAdminDashboardPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    );
    expect(screen.getByRole("heading", { name: "No active week" })).toBeTruthy();
  });

  it("opens Settings for an accepted admin", async () => {
    getLeagueAccess.mockResolvedValue(
      leagueAccess({ isAdmin: true, hasCurrentSeasonParticipation: true }),
    );
    await renderPage(await LeagueSettingsPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }));
    expect(screen.getByRole("heading", { name: "League settings" })).toBeTruthy();
    expect(screen.getByText("Sunday League")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit league name" })).toBeTruthy();
  });

  it("404s Settings for a returning member who has not accepted", async () => {
    getLeagueAccess.mockResolvedValue(pastOnlyAccess());
    await expect(
      LeagueSettingsPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("404s Settings for an accepted member", async () => {
    getLeagueAccess.mockResolvedValue(leagueAccess({ hasCurrentSeasonParticipation: true }));
    await expect(
      LeagueSettingsPage({ params: Promise.resolve({ leagueId: LEAGUE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
