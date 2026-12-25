import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());
const mockMembershipFindUnique = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockLeagueFindUnique = vi.hoisted(() => vi.fn());
const mockWriteHeldCommentary = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    leagueMembership: {
      findUnique: (...args: unknown[]) => mockMembershipFindUnique(...args),
    },
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
    },
    league: {
      findUnique: (...args: unknown[]) => mockLeagueFindUnique(...args),
    },
    season: {
      findFirst: async () => ({ nflSeasonYear: 2025 }),
    },
    seasonParticipation: {
      findUnique: async () => ({ id: "sp-1" }),
    },
  },
}));

vi.mock("@/lib/commentary/write-held-commentary", () => ({
  writeHeldCommentary: (...args: unknown[]) => mockWriteHeldCommentary(...args),
}));

import { POST } from "./route";

const LEAGUE_ID = "lg-1";

function leagueRow() {
  return {
    id: LEAGUE_ID,
    name: "Office",
    isTestLeague: false,
    commentaryEnabled: true,
    commentaryDebug: true,
    commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

function membership(role: LeagueMembershipRole) {
  return {
    id: "mem-1",
    role,
    userId: "u-1",
    leagueId: LEAGUE_ID,
    league: leagueRow(),
  };
}

function postRequest(origin?: string) {
  const headers = new Headers();
  if (origin !== undefined) {
    headers.set("origin", origin);
  }
  return new NextRequest(`http://localhost:3000/api/leagues/${LEAGUE_ID}/commentary-run`, {
    method: "POST",
    headers,
  });
}

function call(origin: string | null = "http://localhost:3000") {
  return POST(postRequest(origin ?? undefined), {
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
  });
}

describe("POST /api/leagues/[leagueId]/commentary-run", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    mockAuth.mockResolvedValue({ user: { id: "u-1" } });
    mockMembershipFindUnique.mockResolvedValue(membership(LeagueMembershipRole.ADMIN));
    mockUserFindUnique.mockResolvedValue({ email: "admin@example.com" });
    mockLeagueFindUnique.mockResolvedValue(leagueRow());
    mockWriteHeldCommentary.mockResolvedValue({
      ok: true,
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: "COMPLETED",
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("writes the note for the configured superuser and does not send mail", async () => {
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });

    const res = await call();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      nflSeasonYear: 2026,
      weekNumber: 13,
      status: "COMPLETED",
      sentences: ["Alice took Buffalo for two."],
      stopReason: null,
    });
    expect(mockWriteHeldCommentary).toHaveBeenCalledWith({
      leagueId: LEAGUE_ID,
      viewerUserId: "u-1",
    });
  });

  it("writes the note for a superuser who is not a member", async () => {
    mockMembershipFindUnique.mockResolvedValue(null);
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });
    mockLeagueFindUnique.mockResolvedValue(leagueRow());

    const res = await call();
    expect(res.status).toBe(200);
    expect(mockWriteHeldCommentary).toHaveBeenCalledWith({
      leagueId: LEAGUE_ID,
      viewerUserId: "u-1",
    });
  });

  it("returns 403 for a league admin and does not write", async () => {
    const res = await call();
    expect(res.status).toBe(403);
    expect(mockWriteHeldCommentary).not.toHaveBeenCalled();
  });

  it("rejects a missing origin before auth", async () => {
    const res = await call(null);
    expect(res.status).toBe(403);
    expect(mockAuth).not.toHaveBeenCalled();
    expect(mockWriteHeldCommentary).not.toHaveBeenCalled();
  });

  it("rejects a mismatched origin before auth", async () => {
    const res = await call("https://evil.example");
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "FORBIDDEN", message: "Invalid origin" },
    });
    expect(mockAuth).not.toHaveBeenCalled();
    expect(mockWriteHeldCommentary).not.toHaveBeenCalled();
  });

  it("returns 401 when signed out", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await call();
    expect(res.status).toBe(401);
    expect(mockWriteHeldCommentary).not.toHaveBeenCalled();
  });

  it("returns 409 when the league has no active week", async () => {
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });
    mockWriteHeldCommentary.mockResolvedValue({ ok: false, code: "NO_ACTIVE_WEEK" });

    const res = await call();
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: { code: "NO_ACTIVE_WEEK", message: "No active week for the note" },
    });
  });

  it("returns 409 when the note was not stored", async () => {
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });
    mockWriteHeldCommentary.mockResolvedValue({
      ok: false,
      code: "NOT_STORED",
      stopReason: "gateway down",
    });

    const res = await call();
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: { code: "NOT_STORED", message: "gateway down" },
    });
  });

  it("returns 500 when the writer throws", async () => {
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });
    mockWriteHeldCommentary.mockRejectedValue(new Error("db down"));

    const res = await call();
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({
      error: { code: "INTERNAL_ERROR", message: "Something went wrong" },
    });
  });
});
