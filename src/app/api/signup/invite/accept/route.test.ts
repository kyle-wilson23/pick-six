import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const accept = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/accept-league-invitation", async () => {
  const actual = await vi.importActual<typeof import("@/lib/accept-league-invitation")>(
    "@/lib/accept-league-invitation",
  );
  return { ...actual, acceptLeagueInvitation: accept };
});

import { InviteAcceptError } from "@/lib/accept-league-invitation";
import { hashInviteToken } from "@/lib/invitations";

import { POST } from "./route";

function request(options: { origin?: string | null; body?: unknown } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const origin = options.origin === undefined ? "http://localhost:3000" : options.origin;
  if (origin) headers.origin = origin;
  return new NextRequest("http://localhost:3000/api/signup/invite/accept", {
    method: "POST",
    headers,
    body: JSON.stringify(options.body ?? { token: "invite-token" }),
  });
}

const session = { user: { id: "user-1", email: "member@example.com" } };

describe("POST /api/signup/invite/accept", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns the origin guard result before reading the session", async () => {
    const response = await POST(request({ origin: "http://evil.example" }));

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: { code: "FORBIDDEN", message: "Invalid origin" },
    });
    expect(auth).not.toHaveBeenCalled();
    expect(accept).not.toHaveBeenCalled();
  });

  it("answers 401 UNAUTHENTICATED when signed out and does not accept", async () => {
    auth.mockResolvedValue(null);

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHENTICATED" } });
    expect(accept).not.toHaveBeenCalled();
  });

  it("answers 403 EMAIL_MISMATCH when the accept function reports a mismatch", async () => {
    auth.mockResolvedValue({ user: { id: "user-2", email: "other@example.com" } });
    accept.mockRejectedValue(new InviteAcceptError("EMAIL_MISMATCH"));

    const response = await POST(request());

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "EMAIL_MISMATCH" } });
  });

  it("answers 400 INVITE_INVALID for INVITE_BAD, including the superuser", async () => {
    auth.mockResolvedValue({ user: { id: "user-ops", email: "ops@example.com" } });
    accept.mockRejectedValue(new InviteAcceptError("INVITE_BAD"));

    const response = await POST(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "INVITE_INVALID" } });
  });

  it("answers 400 for a body without a token and does not accept", async () => {
    auth.mockResolvedValue(session);

    const response = await POST(request({ body: {} }));

    expect(response.status).toBe(400);
    expect(accept).not.toHaveBeenCalled();
  });

  it("answers 200 with the league id and passes the hashed token and session to accept", async () => {
    auth.mockResolvedValue(session);
    accept.mockResolvedValue({
      leagueId: "lg-1",
      leagueName: "Sunday League",
      isTestLeague: false,
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      leagueId: "lg-1",
      leagueName: "Sunday League",
      isTestLeague: false,
    });
    expect(accept).toHaveBeenCalledWith({
      tokenHash: hashInviteToken("invite-token"),
      userId: "user-1",
      userEmail: "member@example.com",
    });
  });
});
