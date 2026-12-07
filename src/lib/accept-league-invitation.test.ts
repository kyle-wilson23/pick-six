import { afterEach, describe, expect, it, vi } from "vitest";

const transaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: { $transaction: transaction },
}));

import { acceptLeagueInvitation, InviteAcceptError } from "./accept-league-invitation";

describe("InviteAcceptError", () => {
  it("exposes error codes for route handlers", () => {
    const bad = new InviteAcceptError("INVITE_BAD");
    expect(bad.code).toBe("INVITE_BAD");
    const mismatch = new InviteAcceptError("EMAIL_MISMATCH");
    expect(mismatch.code).toBe("EMAIL_MISMATCH");
  });
});

const invitation = {
  id: "inv-1",
  invitedEmail: "member@example.com",
  leagueId: "lg-1",
  consumedAt: null,
  expiresAt: new Date("2099-01-01T00:00:00.000Z"),
  league: { name: "Sunday League", isTestLeague: false },
};

describe("acceptLeagueInvitation", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("upserts the membership and the greatest-year row, including a repeat", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const membershipUpserts: unknown[] = [];
    const participationUpserts: unknown[] = [];
    const tx = {
      invitation: {
        findUnique: vi.fn(async () => ({ ...invitation, consumedAt: null })),
        update: vi.fn(async () => ({ ...invitation, consumedAt: new Date() })),
      },
      leagueMembership: {
        upsert: vi.fn(async (args: unknown) => {
          membershipUpserts.push(args);
          return { id: "mem-member" };
        }),
      },
      season: {
        findFirst: vi.fn(
          async (args: { orderBy?: { nflSeasonYear?: "asc" | "desc" } }) => {
            const years = [2024, 2025];
            const sorted = [...years].sort((a, b) =>
              args.orderBy?.nflSeasonYear === "desc" ? b - a : a - b,
            );
            return { nflSeasonYear: sorted[0] };
          },
        ),
      },
      seasonParticipation: {
        upsert: vi.fn(async (args: unknown) => {
          participationUpserts.push(args);
          return { id: "sp-1" };
        }),
      },
    };
    transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));

    await acceptLeagueInvitation({
      tokenHash: "hash",
      userId: "user-member",
      userEmail: "member@example.com",
    });
    await acceptLeagueInvitation({
      tokenHash: "hash",
      userId: "user-member",
      userEmail: "member@example.com",
    });

    expect(membershipUpserts).toHaveLength(2);
    expect(participationUpserts).toEqual([
      expect.objectContaining({
        where: {
          leagueMembershipId_nflSeasonYear: {
            leagueMembershipId: "mem-member",
            nflSeasonYear: 2025,
          },
        },
        create: { leagueMembershipId: "mem-member", nflSeasonYear: 2025 },
      }),
      expect.objectContaining({
        where: {
          leagueMembershipId_nflSeasonYear: {
            leagueMembershipId: "mem-member",
            nflSeasonYear: 2025,
          },
        },
      }),
    ]);
  });

  it("stays INVITE_BAD for the superuser and writes no row", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const tx = {
      invitation: {
        findUnique: vi.fn(async () => ({ ...invitation, invitedEmail: "ops@example.com" })),
        update: vi.fn(),
      },
      leagueMembership: { upsert: vi.fn() },
      season: { findFirst: vi.fn() },
      seasonParticipation: { upsert: vi.fn() },
    };
    transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));

    await expect(
      acceptLeagueInvitation({
        tokenHash: "hash",
        userId: "user-ops",
        userEmail: "ops@example.com",
      }),
    ).rejects.toMatchObject({ code: "INVITE_BAD" });
    expect(tx.leagueMembership.upsert).not.toHaveBeenCalled();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
  });

  it("does not invent a participation row when the league has no season", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const tx = {
      invitation: {
        findUnique: vi.fn(async () => ({ ...invitation })),
        update: vi.fn(async () => ({ ...invitation, consumedAt: new Date() })),
      },
      leagueMembership: {
        upsert: vi.fn(async () => ({ id: "mem-member" })),
      },
      season: { findFirst: vi.fn(async () => null) },
      seasonParticipation: { upsert: vi.fn() },
    };
    transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));

    await acceptLeagueInvitation({
      tokenHash: "hash",
      userId: "user-member",
      userEmail: "member@example.com",
    });

    expect(tx.leagueMembership.upsert).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
  });
});
