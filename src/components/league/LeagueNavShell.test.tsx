// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  AppNavLeagueRootProvider,
  SyncAppNavLeague,
} from "@/components/layout/AppNavLeagueContext";
import { createAppTheme } from "@/theme/create-app-theme";

import { LeagueNavShell } from "./LeagueNavShell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/leagues/lg-1/standings",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next-auth/react", () => ({
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("LeagueNavShell", () => {
  it("renders only Standings, History, and Results for a past-only league context", () => {
    render(
      <ThemeProvider theme={theme}>
        <AppNavLeagueRootProvider>
          <SyncAppNavLeague
            value={{
              leagueId: "lg-1",
              leagueName: "Sunday League",
              isTestLeague: false,
              isAdmin: false,
              isPastOnlyReview: true,
            }}
          >
            <LeagueNavShell userDisplayName="Alex Rivera">
              <div>League content</div>
            </LeagueNavShell>
          </SyncAppNavLeague>
        </AppNavLeagueRootProvider>
      </ThemeProvider>,
    );

    expect(screen.getAllByRole("tab", { name: "Standings" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("tab", { name: "History" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("tab", { name: "Results" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("tab", { name: "Picks" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Rules" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Admin" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Invites" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Settings" })).toBeNull();
  });
});
