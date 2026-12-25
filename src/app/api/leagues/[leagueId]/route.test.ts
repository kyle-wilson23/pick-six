import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());
const mockMembershipFindUnique = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockLeagueFindUnique = vi.hoisted(() => vi.fn());
const mockLeagueUpdate = vi.hoisted(() => vi.fn());
const mockSeasonParticipationFindUnique = vi.hoisted(() => vi.fn());
const mockSeasonParticipationFindFirst = vi.hoisted(() => vi.fn());
const mockBookRowFindFirst = vi.hoisted(() => vi.fn());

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
      update: (...args: unknown[]) => mockLeagueUpdate(...args),
    },
    season: {
      findFirst: async () => ({ nflSeasonYear: 2025 }),
    },
    seasonParticipation: {
      findUnique: (...args: unknown[]) => mockSeasonParticipationFindUnique(...args),
      findFirst: (...args: unknown[]) => mockSeasonParticipationFindFirst(...args),
    },
    bookRow: {
      findFirst: (...args: unknown[]) => mockBookRowFindFirst(...args),
    },
  },
}));

import { PATCH } from "./route";

const LEAGUE_ID = "lg-1";
const CURRENT_NAME = "Office";

function leagueRow(name = CURRENT_NAME) {
  return {
    id: LEAGUE_ID,
    name,
    isTestLeague: false,
    commentaryEnabled: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

function membership(role: LeagueMembershipRole, name = CURRENT_NAME) {
  return {
    id: "mem-1",
    role,
    userId: "u-1",
    leagueId: LEAGUE_ID,
    league: leagueRow(name),
  };
}

function patchRequest(body: string, origin?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (origin !== undefined) {
    headers.set("origin", origin);
  }
  return new NextRequest(`http://localhost:3000/api/leagues/${LEAGUE_ID}`, {
    method: "PATCH",
    headers,
    body,
  });
}

function call(body: string, origin: string | null = "http://localhost:3000") {
  return PATCH(patchRequest(body, origin ?? undefined), {
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
  });
}

function uniqueNameError() {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed on the fields: (`name`)", {
    code: "P2002",
    clientVersion: "7.8.0",
    meta: { target: ["name"] },
  });
}

function liveAdapterUniqueNameError() {
  return {
    code: "P2002",
    meta: {
      modelName: "League",
      driverAdapterError: {
        cause: {
          kind: "UniqueConstraintViolation",
          constraint: { fields: ["name"] },
        },
      },
    },
  };
}

describe("PATCH /api/leagues/[leagueId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    mockAuth.mockResolvedValue({ user: { id: "u-1" } });
    mockMembershipFindUnique.mockResolvedValue(membership(LeagueMembershipRole.ADMIN));
    mockUserFindUnique.mockResolvedValue({ email: "admin@example.com" });
    mockLeagueUpdate.mockImplementation(async (args: { data: { name: string } }) => ({
      name: args.data.name,
    }));
    mockSeasonParticipationFindUnique.mockResolvedValue({ id: "sp-1" });
    mockSeasonParticipationFindFirst.mockResolvedValue(null);
    mockBookRowFindFirst.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects non-JSON without writing", async () => {
    const res = await call("{");
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" },
    });
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
    expect(mockAuth).not.toHaveBeenCalled();
  });

  it("rejects a blank name with VALIDATION_ERROR and does not write", async () => {
    const res = await call(JSON.stringify({ name: "   " }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: { code: "VALIDATION_ERROR", message: "Enter a league name." },
    });
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
    expect(mockAuth).not.toHaveBeenCalled();
  });

  it("rejects a missing origin before auth", async () => {
    const res = await call(JSON.stringify({ name: "Sunday League" }), null);
    expect(res.status).toBe(403);
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
    expect(mockAuth).not.toHaveBeenCalled();
  });

  it("returns 401 when signed out and leaves the name unchanged", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await call(JSON.stringify({ name: "Sunday League" }));
    expect(res.status).toBe(401);
    await expect(res.json()).resolves.toEqual({
      error: { code: "UNAUTHENTICATED", message: "Sign in required" },
    });
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
  });

  it("returns 403 for a member and leaves the name unchanged", async () => {
    mockMembershipFindUnique.mockResolvedValue(membership(LeagueMembershipRole.MEMBER));
    const res = await call(JSON.stringify({ name: "Sunday League" }));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "FORBIDDEN", message: "Admin access required for this league" },
    });
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
  });

  it("stores the trimmed unique name and returns it", async () => {
    const res = await call(JSON.stringify({ name: "  Sunday League  " }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ name: "Sunday League" });
    expect(mockLeagueUpdate).toHaveBeenCalledWith({
      where: { id: LEAGUE_ID },
      data: { name: "Sunday League" },
      select: { name: true },
    });
  });

  it("succeeds when the trimmed name is this league's current name", async () => {
    const res = await call(JSON.stringify({ name: `  ${CURRENT_NAME}  ` }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ name: CURRENT_NAME });
    expect(mockLeagueUpdate).toHaveBeenCalledWith({
      where: { id: LEAGUE_ID },
      data: { name: CURRENT_NAME },
      select: { name: true },
    });
  });

  it("returns 409 when another league already has the name", async () => {
    mockLeagueUpdate.mockRejectedValue(uniqueNameError());
    const res = await call(JSON.stringify({ name: "Taken League" }));
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: {
        code: "DUPLICATE_LEAGUE_NAME",
        message: "Another league already has this name.",
      },
    });
  });

  it("returns 409 for a live driver-adapter unique-name P2002", async () => {
    mockLeagueUpdate.mockRejectedValue(liveAdapterUniqueNameError());
    const res = await call(JSON.stringify({ name: "Taken League" }));
    expect(res.status).toBe(409);
    await expect(res.json()).resolves.toEqual({
      error: {
        code: "DUPLICATE_LEAGUE_NAME",
        message: "Another league already has this name.",
      },
    });
  });

  it("returns 403 for a past-only admin and leaves the name unchanged", async () => {
    mockSeasonParticipationFindUnique.mockResolvedValue(null);
    mockSeasonParticipationFindFirst.mockResolvedValue({ id: "sp-past" });
    const res = await call(JSON.stringify({ name: "Sunday League" }));
    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({
      error: { code: "FORBIDDEN", message: "Admin access required for this league" },
    });
    expect(mockLeagueUpdate).not.toHaveBeenCalled();
  });

  it("lets the configured superuser rename without a membership", async () => {
    mockAuth.mockResolvedValue({ user: { id: "u-ops" } });
    mockMembershipFindUnique.mockResolvedValue(null);
    mockUserFindUnique.mockResolvedValue({ email: "ops@example.com" });
    mockLeagueFindUnique.mockResolvedValue(leagueRow());

    const res = await call(JSON.stringify({ name: "Ops League" }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ name: "Ops League" });
    expect(mockLeagueUpdate).toHaveBeenCalledWith({
      where: { id: LEAGUE_ID },
      data: { name: "Ops League" },
      select: { name: true },
    });
  });
});
