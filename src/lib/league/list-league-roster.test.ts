import { afterEach, describe, expect, it, vi } from "vitest";

const findFirstSeason = vi.hoisted(() => vi.fn());
const findManyParticipations = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    season: { findFirst: findFirstSeason },
    seasonParticipation: { findMany: findManyParticipations },
  },
}));

import { compareLeagueRosterMembers, listLeagueRoster } from "./list-league-roster";

describe("compareLeagueRosterMembers", () => {
  it("sorts by name, then email", () => {
    const a = { user: { name: "Bob", email: "z@x.com" } };
    const b = { user: { name: "Bob", email: "a@x.com" } };
    const c = { user: { name: "Alice", email: "m@x.com" } };
    const sorted = [a, b, c].sort(compareLeagueRosterMembers);
    expect(sorted.map((x) => x.user.email)).toEqual(["m@x.com", "a@x.com", "z@x.com"]);
  });

  it("places null names after non-null names", () => {
    const named = { user: { name: "Zara", email: "z@x.com" } };
    const noname = { user: { name: null, email: "a@x.com" } };
    expect(compareLeagueRosterMembers(named, noname)).toBeLessThan(0);
    expect(compareLeagueRosterMembers(noname, named)).toBeGreaterThan(0);
  });

  it("sorts null-name rows by email", () => {
    const x = { user: { name: null, email: "b@x.com" } };
    const y = { user: { name: null, email: "a@x.com" } };
    expect(compareLeagueRosterMembers(x, y)).toBeGreaterThan(0);
  });
});

type StoredParticipation = {
  nflSeasonYear: number;
  membership: {
    id: string;
    leagueId: string;
    role: "ADMIN" | "MEMBER";
    user: { id: string; name: string | null; email: string; image: string | null };
  };
};

function membership(args: {
  id: string;
  name: string | null;
  email: string;
  role?: "ADMIN" | "MEMBER";
}): StoredParticipation["membership"] {
  return {
    id: args.id,
    leagueId: "lg-1",
    role: args.role ?? "MEMBER",
    user: { id: `user-${args.id}`, name: args.name, email: args.email, image: null },
  };
}

describe("listLeagueRoster", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  function install(rows: StoredParticipation[], seasons: number[] | null = [2024, 2025]) {
    findFirstSeason.mockImplementation(
      async (args: { orderBy?: { nflSeasonYear?: "asc" | "desc" } }) => {
        if (seasons == null || seasons.length === 0) return null;
        const sorted = [...seasons].sort((a, b) =>
          args.orderBy?.nflSeasonYear === "desc" ? b - a : a - b,
        );
        return { nflSeasonYear: sorted[0] };
      },
    );
    findManyParticipations.mockImplementation(
      async (args: {
        where: {
          nflSeasonYear: number;
          membership: { leagueId: string; user?: { email: { not: string } } };
        };
      }) => {
        const excluded = args.where.membership.user?.email.not;
        return rows.filter((row) => {
          if (row.nflSeasonYear !== args.where.nflSeasonYear) return false;
          if (row.membership.leagueId !== args.where.membership.leagueId) return false;
          if (excluded && row.membership.user.email === excluded) return false;
          return true;
        });
      },
    );
  }

  it("omits a membership with no current-year row and a row from an older year", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    install(
      [
        {
          nflSeasonYear: 2024,
          membership: membership({ id: "old", name: "Old Year", email: "old@example.com" }),
        },
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "current", name: "Current Year", email: "current@example.com" }),
        },
      ],
    );

    const roster = await listLeagueRoster("lg-1");

    expect(roster.map((entry) => entry.displayName)).toEqual(["Current Year"]);
  });

  it("returns an empty roster when the league has no season", async () => {
    install([], null);

    const roster = await listLeagueRoster("lg-1");

    expect(roster).toEqual([]);
    expect(findManyParticipations).not.toHaveBeenCalled();
  });

  it("keeps name-then-email order", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    install(
      [
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "zoe", name: "Zoe", email: "zoe@example.com" }),
        },
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "amy-z", name: "Amy", email: "z@example.com" }),
        },
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "amy-a", name: "Amy", email: "a@example.com" }),
        },
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "noname", name: null, email: "noname@example.com" }),
        },
      ],
    );

    const roster = await listLeagueRoster("lg-1");

    expect(roster.map((entry) => entry.user.email)).toEqual([
      "a@example.com",
      "z@example.com",
      "zoe@example.com",
      "noname@example.com",
    ]);
  });

  it("still excludes the superuser email", async () => {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    install(
      [
        {
          nflSeasonYear: 2025,
          membership: membership({
            id: "ops",
            name: "Ops User",
            email: "ops@example.com",
            role: "ADMIN",
          }),
        },
        {
          nflSeasonYear: 2025,
          membership: membership({ id: "member", name: "Member", email: "member@example.com" }),
        },
      ],
    );

    const roster = await listLeagueRoster("lg-1");

    expect(roster.map((entry) => entry.user.email)).toEqual(["member@example.com"]);
  });
});
