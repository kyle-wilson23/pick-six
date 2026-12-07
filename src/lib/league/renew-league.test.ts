import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { hashInviteToken } from "@/lib/invitations";

const leagueFindUnique = vi.hoisted(() => vi.fn());
const seasonFindFirst = vi.hoisted(() => vi.fn());
const transaction = vi.hoisted(() => vi.fn());
const resolveGames = vi.hoisted(() => vi.fn());
const sendEmail = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  prisma: {
    league: { findUnique: leagueFindUnique },
    season: { findFirst: seasonFindFirst },
    $transaction: transaction,
  },
}));

vi.mock("@/lib/nfl/resolve-games-for-league", () => ({
  resolveGamesForLeague: (...args: unknown[]) => resolveGames(...args),
}));

vi.mock("@/lib/email/send-invitation-email", () => ({
  sendInvitationEmail: (...args: unknown[]) => sendEmail(...args),
}));

import { prisma } from "@/lib/db";

import { renewLeague } from "./renew-league";

const LEAGUE_ID = "lg-1";

type Participant = {
  membershipId: string;
  role: "ADMIN" | "MEMBER";
  email: string;
};

type EndedSeason = {
  nflSeasonYear: number;
  firstCompetitionWeek: number;
  simulationWeekCount: number | null;
};

function forbiddenWriters() {
  const deletePair = () => ({ delete: vi.fn(), deleteMany: vi.fn() });
  return {
    league: { create: vi.fn(), ...deletePair() },
    leagueMembership: deletePair(),
    leaguePerson: deletePair(),
    pick: deletePair(),
    bookRow: deletePair(),
    auditLogEntry: deletePair(),
  };
}

function expectNoForbiddenWrites(writers: ReturnType<typeof forbiddenWriters>) {
  expect(writers.league.create).not.toHaveBeenCalled();
  for (const model of [
    writers.league,
    writers.leagueMembership,
    writers.leaguePerson,
    writers.pick,
    writers.bookRow,
    writers.auditLogEntry,
  ]) {
    expect(model.delete).not.toHaveBeenCalled();
    expect(model.deleteMany).not.toHaveBeenCalled();
  }
}

function install(options?: {
  isTestLeague?: boolean;
  leagueName?: string;
  ended?: EndedSeason | null;
  games?: Array<{ weekNumber: number; status: "FINAL" | "SCHEDULED" }>;
  participants?: Participant[];
  sendResult?: boolean;
  seasonCreateError?: unknown;
}) {
  const isTestLeague = options?.isTestLeague ?? false;
  const ended =
    options && "ended" in options
      ? options.ended ?? null
      : {
          nflSeasonYear: 2026,
          firstCompetitionWeek: 1,
          simulationWeekCount: null as number | null,
        };
  const games =
    options?.games ??
    (ended == null ? [] : [{ weekNumber: 18, status: "FINAL" as const }]);
  const participants = options?.participants ?? [];

  vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
  leagueFindUnique.mockResolvedValue({
    name: options?.leagueName ?? "Sunday League",
    isTestLeague,
  });
  seasonFindFirst.mockResolvedValue(ended);
  resolveGames.mockResolvedValue(games);

  let createdNextYear = false;
  const writers = forbiddenWriters();
  const tx = {
    ...writers,
    season: {
      create: vi.fn(async (args: { data: Record<string, unknown> }) => {
        if (options?.seasonCreateError) {
          throw options.seasonCreateError;
        }
        createdNextYear = true;
        return { id: "season-next", ...args.data };
      }),
      findFirst: vi.fn(async () => ({
        nflSeasonYear: createdNextYear && ended ? ended.nflSeasonYear + 1 : ended?.nflSeasonYear,
      })),
    },
    seasonParticipation: {
      findMany: vi.fn(async () =>
        participants.map((participant) => ({
          membership: {
            id: participant.membershipId,
            role: participant.role,
            user: { email: participant.email },
          },
        })),
      ),
      upsert: vi.fn(async () => ({})),
    },
    invitation: {
      updateMany: vi
        .fn<
          (args: {
            where: { leagueId: string; invitedEmail: string; consumedAt: null };
            data: { consumedAt: Date; expiresAt: Date };
          }) => Promise<{ count: number }>
        >()
        .mockResolvedValue({ count: 1 }),
      create: vi
        .fn<
          (args: {
            data: {
              leagueId: string;
              invitedEmail: string;
              tokenHash: string;
              expiresAt: Date;
            };
          }) => Promise<{ id: string }>
        >()
        .mockResolvedValue({ id: "inv-1" }),
    },
    $executeRaw: vi.fn(async (query: TemplateStringsArray, ...values: unknown[]) => {
      void query;
      void values;
      return 1;
    }),
  };

  let inside = false;
  transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => {
    inside = true;
    try {
      return await fn(tx);
    } finally {
      inside = false;
    }
  });
  sendEmail.mockImplementation(async () => {
    expect(inside).toBe(false);
    return options?.sendResult ?? true;
  });

  return { tx, writers, ended, isTestLeague };
}

describe("renewLeague", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  it("does not reference getCurrentNflSeasonYear", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/league/renew-league.ts"), "utf8");
    expect(source).not.toContain("getCurrentNflSeasonYear");
  });

  it("opens the next year, keeps the admin, and invites the member who has no picks", async () => {
    const { tx, writers } = install({
      participants: [
        { membershipId: "mem-admin", role: "ADMIN", email: "admin@example.com" },
        { membershipId: "mem-member", role: "MEMBER", email: "Member@Example.com" },
        { membershipId: "mem-ops", role: "MEMBER", email: "Ops@Example.com" },
      ],
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: true, created: 1, sent: 1, failed: 0 });
    expect(resolveGames).toHaveBeenCalledWith(prisma, {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      isTestLeague: false,
    });
    expect(tx.season.create).toHaveBeenCalledWith({
      data: {
        leagueId: LEAGUE_ID,
        nflSeasonYear: 2027,
        firstCompetitionWeek: 1,
        simulationWeekCount: null,
        preSeasonInitializedAt: null,
        firstCompetitionWeekLockedAt: null,
        simulatedCurrentWeek: null,
      },
    });
    expect(tx.seasonParticipation.findMany).toHaveBeenCalledWith({
      where: {
        nflSeasonYear: 2026,
        membership: { leagueId: LEAGUE_ID },
      },
      select: {
        membership: {
          select: {
            id: true,
            role: true,
            user: { select: { email: true } },
          },
        },
      },
    });
    expect(tx.seasonParticipation.upsert).toHaveBeenCalledTimes(1);
    expect(tx.seasonParticipation.upsert).toHaveBeenCalledWith({
      where: {
        leagueMembershipId_nflSeasonYear: {
          leagueMembershipId: "mem-admin",
          nflSeasonYear: 2027,
        },
      },
      create: { leagueMembershipId: "mem-admin", nflSeasonYear: 2027 },
      update: {},
    });
    expect(tx.invitation.create).toHaveBeenCalledTimes(1);
    const invite = tx.invitation.create.mock.calls[0][0].data;
    expect(invite.leagueId).toBe(LEAGUE_ID);
    expect(invite.invitedEmail).toBe("member@example.com");
    const sent = sendEmail.mock.calls[0]?.[0] as {
      to: string;
      rawToken: string;
      leagueName: string;
      isTestLeague: boolean;
    };
    expect(sent).toMatchObject({
      to: "member@example.com",
      leagueName: "Sunday League",
      isTestLeague: false,
    });
    expect(invite.tokenHash).toBe(hashInviteToken(sent.rawToken));
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expectNoForbiddenWrites(writers);
  });

  it("supersedes a pending invite and still commits the season", async () => {
    const { tx, writers } = install({
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: true, created: 1, sent: 1, failed: 0 });
    expect(tx.season.create).toHaveBeenCalledOnce();
    const superseded = tx.invitation.updateMany.mock.calls[0][0];
    expect(superseded.where).toEqual({
      leagueId: LEAGUE_ID,
      invitedEmail: "member@example.com",
      consumedAt: null,
    });
    expect(superseded.data.consumedAt).toEqual(superseded.data.expiresAt);
    const created = tx.invitation.create.mock.calls[0][0].data;
    expect(created.expiresAt.getTime() - superseded.data.consumedAt.getTime()).toBe(
      14 * 24 * 60 * 60 * 1000,
    );
    const lockCall = tx.$executeRaw.mock.calls[0];
    const statement = lockCall[0].join(" ");
    expect(statement).toContain("pg_advisory_xact_lock");
    expect(statement).toContain("hashtext");
    expect(lockCall).toContain(LEAGUE_ID);
    expect(lockCall).toContain("member@example.com");
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expectNoForbiddenWrites(writers);
  });

  it("copies simulationWeekCount only for a test league", async () => {
    const copied = install({
      isTestLeague: true,
      ended: { nflSeasonYear: 2026, firstCompetitionWeek: 1, simulationWeekCount: 4 },
      games: [{ weekNumber: 4, status: "FINAL" }],
    });

    await renewLeague(LEAGUE_ID);

    expect(copied.tx.season.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        nflSeasonYear: 2027,
        firstCompetitionWeek: 1,
        simulationWeekCount: 4,
        preSeasonInitializedAt: null,
        firstCompetitionWeekLockedAt: null,
        simulatedCurrentWeek: null,
      }),
    });

    vi.clearAllMocks();
    const cleared = install({
      isTestLeague: true,
      ended: { nflSeasonYear: 2026, firstCompetitionWeek: 1, simulationWeekCount: null },
      games: [{ weekNumber: 18, status: "FINAL" }],
    });
    await renewLeague(LEAGUE_ID);
    expect(cleared.tx.season.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ simulationWeekCount: null }),
    });
  });

  it("writes a null simulationWeekCount for a production league even when the ended row has one", async () => {
    const { tx } = install({
      isTestLeague: false,
      ended: { nflSeasonYear: 2026, firstCompetitionWeek: 1, simulationWeekCount: 4 },
      games: [{ weekNumber: 18, status: "FINAL" }],
    });

    await renewLeague(LEAGUE_ID);

    expect(tx.season.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ simulationWeekCount: null }),
    });
  });

  it("does not write a participation row when the ended-year admin is the superuser", async () => {
    const { tx } = install({
      participants: [{ membershipId: "mem-ops", role: "ADMIN", email: "ops@example.com" }],
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: true, created: 0, sent: 0, failed: 0 });
    expect(tx.season.create).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
    expect(tx.invitation.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "there is no season",
      ended: null,
      games: [] as Array<{ weekNumber: number; status: "FINAL" | "SCHEDULED" }>,
      resolvesGames: false,
    },
    {
      name: "the slate is empty",
      ended: { nflSeasonYear: 2026, firstCompetitionWeek: 1, simulationWeekCount: null },
      games: [] as Array<{ weekNumber: number; status: "FINAL" | "SCHEDULED" }>,
      resolvesGames: true,
    },
    {
      name: "the final week is not finalized",
      ended: { nflSeasonYear: 2026, firstCompetitionWeek: 1, simulationWeekCount: null },
      games: [{ weekNumber: 18, status: "SCHEDULED" as const }],
      resolvesGames: true,
    },
  ])("returns SEASON_NOT_OVER and writes nothing when $name", async ({ ended, games, resolvesGames }) => {
    const { tx } = install({ ended, games });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: false, code: "SEASON_NOT_OVER" });
    expect(transaction).not.toHaveBeenCalled();
    expect(tx.season.create).not.toHaveBeenCalled();
    expect(tx.invitation.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    if (resolvesGames) {
      expect(resolveGames).toHaveBeenCalledOnce();
    } else {
      expect(resolveGames).not.toHaveBeenCalled();
    }
  });

  it.each([
    [["leagueId", "nflSeasonYear"]],
    [["league_id", "nfl_season_year"]],
    ["seasons_league_id_nfl_season_year_key"],
  ])("returns SEASON_NOT_OVER and does not send when season.create hits P2002 on %j", async (target) => {
    const { tx } = install({
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
      seasonCreateError: Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
        meta: { target },
      }),
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: false, code: "SEASON_NOT_OVER" });
    expect(tx.invitation.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("returns SEASON_NOT_OVER when the next season exists and has no games", async () => {
    const { tx } = install({
      ended: { nflSeasonYear: 2027, firstCompetitionWeek: 1, simulationWeekCount: null },
      games: [],
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: false, code: "SEASON_NOT_OVER" });
    expect(transaction).not.toHaveBeenCalled();
    expect(tx.season.create).not.toHaveBeenCalled();
    expect(tx.invitation.create).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("counts a false send as failed and does not send that row again", async () => {
    const { tx, writers } = install({
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
      sendResult: false,
    });

    const result = await renewLeague(LEAGUE_ID);

    expect(result).toEqual({ ok: true, created: 1, sent: 0, failed: 1 });
    expect(tx.season.create).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.upsert).not.toHaveBeenCalled();
    expect(tx.invitation.create).toHaveBeenCalledOnce();
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expectNoForbiddenWrites(writers);
  });

  it("rejects a failure before commit and does not send", async () => {
    const { tx } = install({
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
    });
    tx.invitation.create.mockRejectedValueOnce(new Error("db down"));

    await expect(renewLeague(LEAGUE_ID)).rejects.toThrow("db down");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("rejects a P2002 that is not the league-year key and does not send", async () => {
    const { tx } = install({
      participants: [{ membershipId: "mem-member", role: "MEMBER", email: "member@example.com" }],
    });
    tx.invitation.create.mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
        meta: { target: ["tokenHash"] },
      }),
    );

    await expect(renewLeague(LEAGUE_ID)).rejects.toMatchObject({ code: "P2002" });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
