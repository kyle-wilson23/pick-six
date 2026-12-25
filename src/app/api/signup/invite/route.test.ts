import { afterEach, describe, expect, it, vi } from "vitest";

const transaction = vi.hoisted(() => vi.fn());

vi.mock("bcryptjs", () => ({
  default: { hash: async () => "hashed" },
}));

vi.mock("@/lib/db", () => ({
  prisma: { $transaction: transaction },
}));

import { POST } from "./route";

const future = new Date("2099-01-01T00:00:00.000Z");

function signup(
  invitedEmail: string,
  year: number | null,
  options: { user?: { id: string } | null } = {},
) {
  const participation = vi.fn(async () => ({ id: "sp-1" }));
  const membership = vi.fn(async () => ({ id: "mem-new" }));
  const tx = {
    invitation: {
      findUnique: vi.fn(async () => ({
        id: "inv-1",
        invitedEmail,
        leagueId: "lg-1",
        consumedAt: null,
        expiresAt: future,
      })),
      update: vi.fn(async () => ({ id: "inv-1", consumedAt: new Date() })),
    },
    user: {
      findUnique: vi.fn(async () => options.user ?? null),
      create: vi.fn(async () => ({ id: "user-new" })),
    },
    leagueMembership: { upsert: membership },
    season: {
      findFirst: vi.fn(async (args: { orderBy?: { nflSeasonYear?: "asc" | "desc" } }) => {
        if (year == null) return null;
        const years = [2024, 2025];
        const sorted = [...years].sort((a, b) =>
          args.orderBy?.nflSeasonYear === "desc" ? b - a : a - b,
        );
        return { nflSeasonYear: sorted[0] };
      }),
    },
    seasonParticipation: { upsert: participation },
  };
  transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));
  return tx;
}

function request() {
  return new Request("http://localhost:3000/api/signup/invite", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: "invite-token",
      password: "secret1!",
      firstName: "Alex",
      lastName: "Rivera",
    }),
  });
}

describe("POST /api/signup/invite season participation", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("writes the membership and the greatest-year row", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const tx = signup("new@example.com", 2025);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(tx.leagueMembership.upsert).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          leagueMembershipId_nflSeasonYear: {
            leagueMembershipId: "mem-new",
            nflSeasonYear: 2025,
          },
        },
        create: { leagueMembershipId: "mem-new", nflSeasonYear: 2025 },
      }),
    );
  });

  it("rejects the superuser before writing a membership", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const tx = signup("ops@example.com", 2025);

    const response = await POST(request());

    expect(response.status).toBe(400);
    expect(tx.leagueMembership.upsert).not.toHaveBeenCalled();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
  });

  it("refuses signup for an invited address that already has an account", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const tx = signup("member@example.com", 2025, { user: { id: "user-existing" } });

    const response = await POST(request());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "INVITE_INVALID" } });
    expect(tx.user.findUnique).toHaveBeenCalledWith({ where: { email: "member@example.com" } });
    expect(tx.user.create).not.toHaveBeenCalled();
    expect(tx.leagueMembership.upsert).not.toHaveBeenCalled();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
    expect(tx.invitation.update).not.toHaveBeenCalled();
  });
});