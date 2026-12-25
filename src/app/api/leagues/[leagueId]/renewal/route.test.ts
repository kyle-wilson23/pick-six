import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());
const mockRequire = vi.hoisted(() => vi.fn());
const mockRenew = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/league/require-league-admin", async () => {
  const actual = await vi.importActual<typeof import("@/lib/league/require-league-admin")>(
    "@/lib/league/require-league-admin",
  );
  return {
    ...actual,
    requireLeagueAdminAccess: (...args: unknown[]) => mockRequire(...args),
  };
});

vi.mock("@/lib/league/renew-league", () => ({
  renewLeague: (...args: unknown[]) => mockRenew(...args),
}));

import { maxDuration, POST } from "./route";

const LEAGUE_ID = "lg-1";

function post(origin: string | null = "http://localhost:3000") {
  const headers = new Headers();
  if (origin) {
    headers.set("origin", origin);
  }
  return POST(
    new NextRequest(`http://localhost:3000/api/leagues/${LEAGUE_ID}/renewal`, {
      method: "POST",
      headers,
    }),
    { params: Promise.resolve({ leagueId: LEAGUE_ID }) },
  );
}

describe("POST /api/leagues/[leagueId]/renewal", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("exports the invitation send duration", () => {
    expect(maxDuration).toBe(300);
  });

  it("rejects a foreign origin before auth and writes nothing", async () => {
    const response = await post("https://evil.example");

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: { code: "FORBIDDEN", message: "Invalid origin" },
    });
    expect(mockAuth).not.toHaveBeenCalled();
    expect(mockRequire).not.toHaveBeenCalled();
    expect(mockRenew).not.toHaveBeenCalled();
  });

  it("returns 401 when signed out and writes nothing", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await post();

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: { code: "UNAUTHENTICATED", message: "Sign in required" },
    });
    expect(mockRequire).not.toHaveBeenCalled();
    expect(mockRenew).not.toHaveBeenCalled();
  });

  it("returns 403 for a non-admin and writes nothing", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockRequire.mockResolvedValue(null);

    const response = await post();

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: { code: "FORBIDDEN", message: "Admin access required for this league" },
    });
    expect(mockRequire).toHaveBeenCalledWith("user-1", LEAGUE_ID);
    expect(mockRenew).not.toHaveBeenCalled();
  });

  it("returns 409 when the season is not over", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockRequire.mockResolvedValue({ isAdmin: true });
    mockRenew.mockResolvedValue({ ok: false, code: "SEASON_NOT_OVER" });

    const response = await post();

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: { code: "SEASON_NOT_OVER", message: "This season is not over" },
    });
    expect(mockRenew).toHaveBeenCalledWith(LEAGUE_ID);
  });

  it("returns the invitation counts on 200", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockRequire.mockResolvedValue({ isAdmin: true });
    mockRenew.mockResolvedValue({ ok: true, created: 1, sent: 1, failed: 0 });

    const response = await post();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ created: 1, sent: 1, failed: 0 });
    expect(mockRenew).toHaveBeenCalledWith(LEAGUE_ID);
  });

  it("returns 500 when renewal throws before commit", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockRequire.mockResolvedValue({ isAdmin: true });
    mockRenew.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await post();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
  });
});
