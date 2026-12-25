import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const transaction = vi.hoisted(() => vi.fn());
/** Points at the in-memory store for the access-flip case. Unused by the other cases. */
const sharedDb = vi.hoisted(() => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  current: null as any,
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: transaction,
    leagueMembership: {
      findUnique: (args: unknown) => sharedDb.current!.leagueMembership.findUnique(args),
    },
    user: { findUnique: (args: unknown) => sharedDb.current!.user.findUnique(args) },
    season: { findFirst: (args: unknown) => sharedDb.current!.season.findFirst(args) },
    seasonParticipation: {
      findUnique: (args: unknown) => sharedDb.current!.seasonParticipation.findUnique(args),
      findFirst: (args: unknown) => sharedDb.current!.seasonParticipation.findFirst(args),
    },
    bookRow: {
      findFirst: async () => null,
    },
  },
}));

import { acceptLeagueInvitation, InviteAcceptError } from "./accept-league-invitation";
import { loadLeagueAccess } from "./league/get-league-access";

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

type Participation = { leagueMembershipId: string; nflSeasonYear: number };

const leagueRow = {
  id: "lg-1",
  name: "Sunday League",
  isTestLeague: false,
  commentaryEnabled: false,
  commentaryDebug: false,
  commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

/**
 * One in-memory league for a returning member. `mem-1` was a member of 2025 and the league
 * has since been renewed to 2026. The fake has no leaguePerson, bookRow, pick, auditLogEntry,
 * or delete method, so any call to one of those throws.
 */
function renewedLeagueStore() {
  const memberships: Array<{
    id: string;
    userId: string;
    leagueId: string;
    role: LeagueMembershipRole;
  }> = [
    {
      id: "mem-1",
      userId: "user-1",
      leagueId: "lg-1",
      role: LeagueMembershipRole.MEMBER,
    },
  ];
  const seasons = [2025, 2026];
  const participations: Participation[] = [{ leagueMembershipId: "mem-1", nflSeasonYear: 2025 }];
  const membershipUpserts: Array<{ update: unknown }> = [];
  const participationUpserts: Array<{ create: Participation }> = [];

  const db = {
    invitation: {
      findUnique: vi.fn(async () => ({ ...invitation, consumedAt: null })),
      update: vi.fn(async () => ({ ...invitation, consumedAt: new Date() })),
    },
    user: {
      findUnique: vi.fn(async () => ({ email: "member@example.com" })),
    },
    leagueMembership: {
      findUnique: vi.fn(
        async (args: { where: { userId_leagueId: { userId: string; leagueId: string } } }) => {
          const key = args.where.userId_leagueId;
          const found = memberships.find(
            (row) => row.userId === key.userId && row.leagueId === key.leagueId,
          );
          return found ? { ...found, league: leagueRow } : null;
        },
      ),
      upsert: vi.fn(
        async (args: {
          where: { userId_leagueId: { userId: string; leagueId: string } };
          create: { userId: string; leagueId: string; role: LeagueMembershipRole };
          update: unknown;
        }) => {
          membershipUpserts.push({ update: args.update });
          const key = args.where.userId_leagueId;
          const found = memberships.find(
            (row) => row.userId === key.userId && row.leagueId === key.leagueId,
          );
          if (found) return found;
          const created = { id: `mem-${memberships.length + 1}`, ...args.create };
          memberships.push(created);
          return created;
        },
      ),
    },
    season: {
      findFirst: vi.fn(async (args: { orderBy?: { nflSeasonYear?: "asc" | "desc" } }) => {
        const sorted = [...seasons].sort((a, b) =>
          args.orderBy?.nflSeasonYear === "desc" ? b - a : a - b,
        );
        return { nflSeasonYear: sorted[0] };
      }),
    },
    seasonParticipation: {
      findUnique: vi.fn(
        async (args: {
          where: { leagueMembershipId_nflSeasonYear: Participation };
        }) => {
          const key = args.where.leagueMembershipId_nflSeasonYear;
          return (
            participations.find(
              (row) =>
                row.leagueMembershipId === key.leagueMembershipId &&
                row.nflSeasonYear === key.nflSeasonYear,
            ) ?? null
          );
        },
      ),
      findFirst: vi.fn(
        async (args: {
          where: { leagueMembershipId: string; nflSeasonYear: { lt: number } };
        }) => {
          return (
            participations.find(
              (row) =>
                row.leagueMembershipId === args.where.leagueMembershipId &&
                row.nflSeasonYear < args.where.nflSeasonYear.lt,
            ) ?? null
          );
        },
      ),
      upsert: vi.fn(
        async (args: {
          where: { leagueMembershipId_nflSeasonYear: Participation };
          create: Participation;
        }) => {
          participationUpserts.push({ create: args.create });
          const key = args.where.leagueMembershipId_nflSeasonYear;
          const found = participations.find(
            (row) =>
              row.leagueMembershipId === key.leagueMembershipId &&
              row.nflSeasonYear === key.nflSeasonYear,
          );
          if (found) return found;
          participations.push({ ...args.create });
          return args.create;
        },
      ),
    },
  };

  transaction.mockImplementation(async (fn: (client: typeof db) => Promise<unknown>) => fn(db));
  sharedDb.current = db;
  return { db, memberships, participations, membershipUpserts, participationUpserts };
}

const returningMember = {
  tokenHash: "hash",
  userId: "user-1",
  userEmail: "Member@Example.com",
};

describe("acceptLeagueInvitation for a renewed league", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    sharedDb.current = null;
  });

  it("keeps the membership id and role, writes only the greatest year, and consumes the invitation", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const store = renewedLeagueStore();

    const result = await acceptLeagueInvitation(returningMember);

    expect(result).toEqual({
      leagueId: "lg-1",
      leagueName: "Sunday League",
      isTestLeague: false,
    });
    expect(store.memberships).toEqual([
      {
        id: "mem-1",
        userId: "user-1",
        leagueId: "lg-1",
        role: LeagueMembershipRole.MEMBER,
      },
    ]);
    expect(store.db.leagueMembership.upsert).toHaveBeenCalledOnce();
    expect(store.membershipUpserts).toEqual([{ update: {} }]);
    expect(store.db.seasonParticipation.upsert).toHaveBeenCalledOnce();
    expect(store.participationUpserts).toEqual([
      { create: { leagueMembershipId: "mem-1", nflSeasonYear: 2026 } },
    ]);
    expect(store.participations).toEqual([
      { leagueMembershipId: "mem-1", nflSeasonYear: 2025 },
      { leagueMembershipId: "mem-1", nflSeasonYear: 2026 },
    ]);
    expect(store.db.invitation.update).toHaveBeenCalledOnce();
    expect(store.db.invitation.update).toHaveBeenCalledWith({
      where: { id: "inv-1" },
      data: { consumedAt: expect.any(Date) },
    });
  });

  it("never touches a person, book row, pick, audit entry, or delete", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const store = renewedLeagueStore();

    expect(Object.keys(store.db).sort()).toEqual(
      ["invitation", "leagueMembership", "season", "seasonParticipation", "user"].sort(),
    );
    for (const model of Object.values(store.db)) {
      expect(Object.keys(model).some((method) => /delete/i.test(method))).toBe(false);
    }
    for (const missing of ["leaguePerson", "bookRow", "pick", "auditLogEntry"]) {
      expect(missing in store.db).toBe(false);
    }

    await expect(acceptLeagueInvitation(returningMember)).resolves.toMatchObject({
      leagueId: "lg-1",
    });
  });

  it("does not mention a league person in its source", () => {
    const source = readFileSync(
      fileURLToPath(new URL("./accept-league-invitation.ts", import.meta.url)),
      "utf8",
    );
    expect(source).not.toMatch(/leaguePerson/i);
    expect(source).not.toMatch(/ensureLeaguePersons/);
  });

  it("opens past-year review before accept and full membership after", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const env = { SUPERUSER_EMAIL: "ops@example.com" };
    const store = renewedLeagueStore();

    expect(await loadLeagueAccess("user-1", "lg-1", env)).toMatchObject({
      membership: { id: "mem-1", role: LeagueMembershipRole.MEMBER },
      isParticipant: true,
      isSuperuser: false,
      hasCurrentSeasonParticipation: false,
    });
    expect(
      await store.db.leagueMembership.findUnique({
        where: { userId_leagueId: { userId: "user-1", leagueId: "lg-1" } },
      }),
    ).toMatchObject({ id: "mem-1" });

    await acceptLeagueInvitation(returningMember);

    const access = await loadLeagueAccess("user-1", "lg-1", env);
    expect(access).toMatchObject({
      membership: { id: "mem-1", role: LeagueMembershipRole.MEMBER },
      isParticipant: true,
      isSuperuser: false,
      hasCurrentSeasonParticipation: true,
    });
    expect(store.participations).toContainEqual({
      leagueMembershipId: "mem-1",
      nflSeasonYear: 2025,
    });
    expect(
      await store.db.leagueMembership.findUnique({
        where: { userId_leagueId: { userId: "user-1", leagueId: "lg-1" } },
      }),
    ).toMatchObject({ id: "mem-1" });
  });

  it("refuses the superuser as the session email without writing a row", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    const store = renewedLeagueStore();
    store.db.invitation.findUnique.mockResolvedValue({
      ...invitation,
      invitedEmail: "ops@example.com",
      consumedAt: null,
    });

    await expect(
      acceptLeagueInvitation({ ...returningMember, userEmail: "ops@example.com" }),
    ).rejects.toMatchObject({ code: "INVITE_BAD" });
    expect(store.db.leagueMembership.upsert).not.toHaveBeenCalled();
    expect(store.db.seasonParticipation.upsert).not.toHaveBeenCalled();
    expect(store.db.invitation.update).not.toHaveBeenCalled();
  });
});
