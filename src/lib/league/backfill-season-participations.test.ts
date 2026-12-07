import { LeagueMembershipRole, type PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { backfillSeasonParticipations } from "./backfill-season-participations";

type MembershipRow = {
  id: string;
  leagueId: string;
  role: typeof LeagueMembershipRole.ADMIN | typeof LeagueMembershipRole.MEMBER;
  user: { email: string };
};

type ParticipationRow = { leagueMembershipId: string; nflSeasonYear: number };

function memoryDb(seed: {
  seasons: Array<{ leagueId: string; nflSeasonYear: number }>;
  memberships: MembershipRow[];
}) {
  const rows: ParticipationRow[] = [];
  let createManyCalls = 0;
  const db = {
    season: {
      findMany: async () => seed.seasons,
    },
    leagueMembership: {
      findMany: async () => seed.memberships,
    },
    seasonParticipation: {
      createMany: async ({
        data,
        skipDuplicates,
      }: {
        data: ParticipationRow[];
        skipDuplicates?: boolean;
      }) => {
        createManyCalls += 1;
        let count = 0;
        for (const row of data) {
          const exists = rows.some(
            (current) =>
              current.leagueMembershipId === row.leagueMembershipId &&
              current.nflSeasonYear === row.nflSeasonYear,
          );
          if (exists) {
            if (!skipDuplicates) {
              throw new Error("unique constraint");
            }
            continue;
          }
          rows.push({ ...row });
          count += 1;
        }
        return { count };
      },
    },
  };
  return { db: db as unknown as PrismaClient, rows, createManyCalls: () => createManyCalls };
}

const admin = {
  id: "mem-admin",
  leagueId: "lg-1",
  role: LeagueMembershipRole.ADMIN,
  user: { email: "admin@example.com" },
};

const member = {
  id: "mem-member",
  leagueId: "lg-1",
  role: LeagueMembershipRole.MEMBER,
  user: { email: "member@example.com" },
};

describe("backfillSeasonParticipations", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("writes one current-year row for the admin and the member", async () => {
    const { db, rows } = memoryDb({
      seasons: [
        { leagueId: "lg-1", nflSeasonYear: 2024 },
        { leagueId: "lg-1", nflSeasonYear: 2025 },
      ],
      memberships: [admin, member],
    });

    await backfillSeasonParticipations(db, { SUPERUSER_EMAIL: "ops@example.com" });

    expect(rows).toEqual([
      { leagueMembershipId: "mem-admin", nflSeasonYear: 2025 },
      { leagueMembershipId: "mem-member", nflSeasonYear: 2025 },
    ]);
  });

  it("writes the greatest year when that year is not the calendar year", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00.000Z"));
    const { db, rows } = memoryDb({
      seasons: [{ leagueId: "lg-1", nflSeasonYear: 2024 }],
      memberships: [admin],
    });

    await backfillSeasonParticipations(db, { SUPERUSER_EMAIL: "ops@example.com" });

    expect(rows).toEqual([{ leagueMembershipId: "mem-admin", nflSeasonYear: 2024 }]);
  });

  it("skips a membership whose email is the normalized superuser", async () => {
    const { db, rows } = memoryDb({
      seasons: [{ leagueId: "lg-1", nflSeasonYear: 2025 }],
      memberships: [
        {
          id: "mem-ops",
          leagueId: "lg-1",
          role: LeagueMembershipRole.ADMIN,
          user: { email: "Ops@Example.com" },
        },
        member,
      ],
    });

    await backfillSeasonParticipations(db, { SUPERUSER_EMAIL: " ops@example.com " });

    expect(rows).toEqual([{ leagueMembershipId: "mem-member", nflSeasonYear: 2025 }]);
  });

  it("includes every admin and member when the superuser email is blank or unset", async () => {
    const memberships = [
      {
        id: "mem-ops",
        leagueId: "lg-1",
        role: LeagueMembershipRole.ADMIN,
        user: { email: "ops@example.com" },
      },
      member,
    ];
    const expected = [
      { leagueMembershipId: "mem-ops", nflSeasonYear: 2025 },
      { leagueMembershipId: "mem-member", nflSeasonYear: 2025 },
    ];

    const blank = memoryDb({
      seasons: [{ leagueId: "lg-1", nflSeasonYear: 2025 }],
      memberships,
    });
    await backfillSeasonParticipations(blank.db, { SUPERUSER_EMAIL: "   " });
    expect(blank.rows).toEqual(expected);

    const unset = memoryDb({
      seasons: [{ leagueId: "lg-1", nflSeasonYear: 2025 }],
      memberships,
    });
    await backfillSeasonParticipations(unset.db, {});
    expect(unset.rows).toEqual(expected);
  });

  it("writes each league's own greatest year and skips a membership whose league has no season", async () => {
    const { db, rows } = memoryDb({
      seasons: [
        { leagueId: "lg-a", nflSeasonYear: 2024 },
        { leagueId: "lg-a", nflSeasonYear: 2025 },
        { leagueId: "lg-b", nflSeasonYear: 2022 },
        { leagueId: "lg-b", nflSeasonYear: 2023 },
      ],
      memberships: [
        {
          id: "mem-a",
          leagueId: "lg-a",
          role: LeagueMembershipRole.ADMIN,
          user: { email: "a@example.com" },
        },
        {
          id: "mem-b",
          leagueId: "lg-b",
          role: LeagueMembershipRole.MEMBER,
          user: { email: "b@example.com" },
        },
        {
          id: "mem-c",
          leagueId: "lg-c",
          role: LeagueMembershipRole.MEMBER,
          user: { email: "c@example.com" },
        },
      ],
    });

    await backfillSeasonParticipations(db, { SUPERUSER_EMAIL: "ops@example.com" });

    expect(rows).toEqual([
      { leagueMembershipId: "mem-a", nflSeasonYear: 2025 },
      { leagueMembershipId: "mem-b", nflSeasonYear: 2023 },
    ]);
  });

  it("writes no row when the league has no season", async () => {
    const { db, rows, createManyCalls } = memoryDb({
      seasons: [],
      memberships: [admin, member],
    });

    await backfillSeasonParticipations(db, {});

    expect(rows).toEqual([]);
    expect(createManyCalls()).toBe(0);
  });

  it("does not duplicate rows on a second run", async () => {
    const { db, rows } = memoryDb({
      seasons: [
        { leagueId: "lg-1", nflSeasonYear: 2024 },
        { leagueId: "lg-1", nflSeasonYear: 2025 },
      ],
      memberships: [admin, member],
    });
    const env = { SUPERUSER_EMAIL: "ops@example.com" };

    await backfillSeasonParticipations(db, env);
    await backfillSeasonParticipations(db, env);

    expect(rows).toEqual([
      { leagueMembershipId: "mem-admin", nflSeasonYear: 2025 },
      { leagueMembershipId: "mem-member", nflSeasonYear: 2025 },
    ]);
  });
});
