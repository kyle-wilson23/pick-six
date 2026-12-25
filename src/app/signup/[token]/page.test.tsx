// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ColorModeProvider } from "@/components/color-mode/color-mode-context";
import { buildInviteLoginHref } from "@/lib/invite-login-href";
import { createAppTheme } from "@/theme/create-app-theme";

import SignupInvitePage from "./page";

const auth = vi.hoisted(() => vi.fn());
const getSignupInvitePreview = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
const signOut = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/signup-invite-preview", () => ({ getSignupInvitePreview }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
}));
vi.mock("next-auth/react", () => ({ signOut, signIn: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");
const TOKEN = "invite-token";
const INVITED = "member@example.com";

async function renderPage() {
  const page = await SignupInvitePage({ params: Promise.resolve({ token: TOKEN }) });
  return render(
    <ThemeProvider theme={theme}>
      <ColorModeProvider initialMode="dark">{page}</ColorModeProvider>
    </ThemeProvider>,
  );
}

function alreadyRegistered() {
  getSignupInvitePreview.mockResolvedValue({
    status: "already_registered",
    invitedEmail: INVITED,
    league: { name: "Sunday League" },
  });
}

describe("SignupInvitePage for a renewal invitation", () => {
  beforeEach(() => {
    alreadyRegistered();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("links a signed-out visitor to sign in and return to the invitation", async () => {
    auth.mockResolvedValue(null);

    await renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Accept invitation" })).toBeTruthy();
    const link = screen.getByRole("link", { name: "Sign in to accept" });
    expect(link.getAttribute("href")).toBe(buildInviteLoginHref(TOKEN));
    expect(link.getAttribute("href")).toBe("/login?callbackUrl=%2Fsignup%2Finvite-token");
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
  });

  it("names both emails and offers a switch when another account is signed in", async () => {
    auth.mockResolvedValue({ user: { id: "user-2", email: "other@example.com" } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("other@example.com");
    expect(alert.textContent).toContain(INVITED);
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Sign out and sign in" }));
    await waitFor(() => {
      expect(signOut).toHaveBeenCalledWith({ callbackUrl: buildInviteLoginHref(TOKEN) });
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the token and routes to the league when the session matches, ignoring case", async () => {
    auth.mockResolvedValue({ user: { id: "user-1", email: "Member@Example.com" } });
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ ok: true, leagueId: "lg-1", leagueName: "Sunday League" }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();

    expect(screen.queryByRole("link", { name: "Sign in to accept" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Join Sunday League" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/leagues/lg-1");
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/signup/invite/accept",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token: TOKEN }),
      }),
    );
  });

  it("shows the error message from a 400 body and does not route", async () => {
    auth.mockResolvedValue({ user: { id: "user-1", email: INVITED } });
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: { code: "INVITE_INVALID", message: "This invitation link is invalid or has expired." },
          }),
          { status: 400, headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Join Sunday League" }));

    await waitFor(() => {
      expect(screen.getByText("This invitation link is invalid or has expired.")).toBeTruthy();
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("shows the create-account form when the invited address has no account", async () => {
    getSignupInvitePreview.mockResolvedValue({
      status: "valid",
      invitedEmail: INVITED,
      league: { name: "Sunday League" },
    });
    auth.mockResolvedValue(null);

    await renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Create your account" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
    expect(screen.getByLabelText(/First name/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sign in to accept" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Join/ })).toBeNull();
  });
});
