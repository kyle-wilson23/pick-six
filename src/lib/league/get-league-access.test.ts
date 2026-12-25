import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueMembership = vi.hoisted(() => vi.fn());
const findUniqueUser = vi.hoisted(() => vi.fn());
const findFirstSeason = vi.hoisted(() => vi.fn());
const findUniqueParticipation = vi.hoisted(() => vi.fn());
const findFirstParticipation = vi.hoisted(() => vi.fn());
const findFirstBookRow = vi.hoisted(() => vi.fn());
const findUniqueLeague = vi.hoisted(() => vi.fn());
const deleteMembership = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    leagueMembership: {
      findUnique: findUniqueMembership,
      delete: deleteMembership,
    },
    user: { findUnique: findUniqueUser },
    season: { findFirst: findFirstSeason },
    seasonParticipation: {
      findUnique: findUniqueParticipation,
      findFirst: findFirstParticipation,
    },
    bookRow: { findFirst: findFirstBookRow },
    league: { findUnique: findUniqueLeague },
  },
}));

import { loadLeagueAccess, resolveLeagueAccess } from "./get-league-access";

const league = {
  id: "lg-1",
  name: "Test",
  isTestLeague: false,
  commentaryEnabled: false,
  commentaryDebug: false,
  commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
};

const adminMembership = {
  id: "mem-1",
  role: LeagueMembershipRole.ADMIN,
  userId: "u-1",
  leagueId: "lg-1",
};

const memberMembership = {
  ...adminMembership,
  role: LeagueMembershipRole.MEMBER,
};

const env = { SUPERUSER_EMAIL: "ops@example.com" };

describe("resolveLeagueAccess", () => {
  it("returns null without league", () => {
    expect(
      resolveLeagueAccess({
        userEmail: "ops@example.com",
        membership: null,
        league: null,
        env,
      }),
    ).toBeNull();
  });

  it("returns null for a non-member when env does not match", () => {
    expect(
      resolveLeagueAccess({
        userEmail: "player@example.com",
        membership: null,
        league,
        env,
      }),
    ).toBeNull();
  });

  it("allows a superuser with no membership to view as admin, not participant", () => {
    const access = resolveLeagueAccess({
      userEmail: "ops@example.com",
      membership: null,
      league,
      env,
    });
    expect(access).toMatchObject({
      membership: null,
      isSuperuser: true,
      isAdmin: true,
      isParticipant: false,
    });
  });

  it("keeps a normal admin as participant and admin", () => {
    const access = resolveLeagueAccess({
      userEmail: "admin@example.com",
      membership: adminMembership,
      league,
      env,
    });
    expect(access).toMatchObject({
      isSuperuser: false,
      isAdmin: true,
      isParticipant: true,
      league: { commentaryEnabled: false },
    });
  });

  it("returns the saved commentaryEnabled value on a later read", () => {
    const access = resolveLeagueAccess({
      userEmail: "admin@example.com",
      membership: adminMembership,
      league: { ...league, commentaryEnabled: true },
      env,
    });
    expect(access?.league.commentaryEnabled).toBe(true);
  });

  it("returns the saved commentaryDebug value on a later read", () => {
    const access = resolveLeagueAccess({
      userEmail: "admin@example.com",
      membership: adminMembership,
      league: { ...league, commentaryDebug: true },
      env,
    });
    expect(access?.league.commentaryDebug).toBe(true);
  });

  it("returns the saved commentary ceiling on a later read", () => {
    const access = resolveLeagueAccess({
      userEmail: "ops@example.com",
      membership: null,
      league: { ...league, commentaryWeeklyCeilingUsd: new Prisma.Decimal("2.5") },
      env,
    });
    expect(access?.league.commentaryWeeklyCeilingUsd.toString()).toBe("2.5");
  });

  it("keeps a normal member as participant, not admin", () => {
    const access = resolveLeagueAccess({
      userEmail: "member@example.com",
      membership: memberMembership,
      league,
      env,
    });
    expect(access).toMatchObject({
      isSuperuser: false,
      isAdmin: false,
      isParticipant: true,
    });
  });

  it("strips participant from a superuser who also has an ADMIN membership", () => {
    const access = resolveLeagueAccess({
      userEmail: "ops@example.com",
      membership: adminMembership,
      league,
      env,
    });
    expect(access).toMatchObject({
      isSuperuser: true,
      isAdmin: true,
      isParticipant: false,
    });
  });

  it("treats nobody as superuser when env is unset", () => {
    const access = resolveLeagueAccess({
      userEmail: "ops@example.com",
      membership: adminMembership,
      league,
      env: {},
    });
    expect(access).toMatchObject({
      isSuperuser: false,
      isAdmin: true,
      isParticipant: true,
    });
  });
});

describe("loadLeagueAccess", () => {
  const env = { SUPERUSER_EMAIL: "ops@example.com" };

  beforeEach(() => {
    vi.clearAllMocks();
    findUniqueUser.mockResolvedValue({ email: "member@example.com" });
    const seasons = [
      { leagueId: "lg-1", nflSeasonYear: 2024 },
      { leagueId: "lg-1", nflSeasonYear: 2025 },
    ];
    findFirstSeason.mockImplementation(
      async (args: { where?: { leagueId?: string }; orderBy?: { nflSeasonYear?: "asc" | "desc" } }) => {
        const matching = seasons.filter((season) => season.leagueId === args.where?.leagueId);
        if (matching.length === 0) return null;
        const sorted = [...matching].sort((a, b) =>
          args.orderBy?.nflSeasonYear === "desc" ? b.nflSeasonYear - a.nflSeasonYear : a.nflSeasonYear - b.nflSeasonYear,
        );
        return { nflSeasonYear: sorted[0].nflSeasonYear };
      },
    );
    findUniqueParticipation.mockImplementation(
      async (args: {
        where: { leagueMembershipId_nflSeasonYear: { leagueMembershipId: string; nflSeasonYear: number } };
      }) => {
        const key = args.where.leagueMembershipId_nflSeasonYear;
        const greatest = Math.max(...seasons.map((season) => season.nflSeasonYear));
        if (key.leagueMembershipId === memberMembership.id && key.nflSeasonYear === greatest) {
          return { id: "sp-1" };
        }
        return null;
      },
    );
    findUniqueLeague.mockResolvedValue(league);
    findFirstParticipation.mockResolvedValue(null);
    findFirstBookRow.mockResolvedValue(null);
  });

  it("opens a member who has a current-year row", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toMatchObject({
      membership: { id: "mem-1" },
      isSuperuser: false,
      isAdmin: false,
      isParticipant: true,
      hasCurrentSeasonParticipation: true,
    });
    expect(deleteMembership).not.toHaveBeenCalled();
  });

  it("opens a member with an earlier participation year and no current-year row", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });
    findUniqueParticipation.mockResolvedValue(null);
    findFirstParticipation.mockResolvedValue({ id: "sp-2024" });

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toMatchObject({
      membership: { id: "mem-1" },
      isSuperuser: false,
      isAdmin: false,
      isParticipant: true,
      hasCurrentSeasonParticipation: false,
    });
    expect(findFirstBookRow).not.toHaveBeenCalled();
    expect(deleteMembership).not.toHaveBeenCalled();
  });

  it("opens a member with a book row and no participation year", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });
    findUniqueParticipation.mockResolvedValue(null);
    findFirstParticipation.mockResolvedValue(null);
    findFirstBookRow.mockResolvedValue({ id: "book-1" });

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toMatchObject({
      membership: { id: "mem-1" },
      hasCurrentSeasonParticipation: false,
    });
    expect(findFirstBookRow).toHaveBeenCalledWith({
      where: {
        nflSeasonYear: { lt: 2025 },
        leaguePerson: { leagueId: "lg-1", leagueMembershipId: "mem-1" },
      },
      select: { id: true },
    });
    expect(deleteMembership).not.toHaveBeenCalled();
  });

  it("returns null when the only book row is for the current season year", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });
    findUniqueParticipation.mockResolvedValue(null);
    findFirstParticipation.mockResolvedValue(null);
    findFirstBookRow.mockImplementation(
      async (args: { where?: { nflSeasonYear?: { lt?: number } } }) => {
        if (args.where?.nflSeasonYear?.lt === 2025) {
          return null;
        }
        return { id: "book-2025" };
      },
    );

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toBeNull();
    expect(deleteMembership).not.toHaveBeenCalled();
  });

  it("returns null for a ghost membership with no participation and no book row", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });
    findUniqueParticipation.mockResolvedValue(null);

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toBeNull();
    expect(deleteMembership).not.toHaveBeenCalled();
    expect(findUniqueMembership).toHaveBeenCalled();
  });

  it("returns null for a member when the league has no season", async () => {
    findUniqueMembership.mockResolvedValue({ ...memberMembership, league });
    findFirstSeason.mockResolvedValue(null);

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toBeNull();
    expect(findUniqueParticipation).not.toHaveBeenCalled();
    expect(deleteMembership).not.toHaveBeenCalled();
  });

  it("keeps superuser flags when they have a membership and no participation row", async () => {
    findUniqueMembership.mockResolvedValue({ ...adminMembership, league });
    findUniqueUser.mockResolvedValue({ email: "ops@example.com" });
    findUniqueParticipation.mockResolvedValue(null);

    const access = await loadLeagueAccess("u-1", "lg-1", env);

    expect(access).toMatchObject({
      membership: { id: "mem-1" },
      isSuperuser: true,
      isAdmin: true,
      isParticipant: false,
      hasCurrentSeasonParticipation: true,
    });
    expect(findUniqueParticipation).not.toHaveBeenCalled();
  });
});
