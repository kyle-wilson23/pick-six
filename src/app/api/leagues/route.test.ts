import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());
const transaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/db", () => ({
  prisma: { $transaction: transaction },
}));

import { POST } from "./route";

function post(body: unknown) {
  return POST(
    new NextRequest("http://localhost:3000/api/leagues", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/leagues season participation", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
  });

  function install(email: string) {
    vi.stubEnv("SUPERUSER_EMAIL", "ops@example.com");
    vi.stubEnv("NFL_SEASON_YEAR", "2025");
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    const participation = vi.fn(async () => ({ id: "sp-1" }));
    const tx = {
      league: {
        create: vi.fn(async ({ data }: { data: { name: string; isTestLeague: boolean } }) => ({
          id: "lg-new",
          name: data.name,
          isTestLeague: data.isTestLeague,
        })),
      },
      season: {
        create: vi.fn(
          async ({
            data,
          }: {
            data: { nflSeasonYear: number; firstCompetitionWeek: number; simulationWeekCount: number | null };
          }) => ({
            id: "season-new",
            nflSeasonYear: data.nflSeasonYear,
            firstCompetitionWeek: data.firstCompetitionWeek,
            firstCompetitionWeekLockedAt: null,
            simulationWeekCount: data.simulationWeekCount,
            simulatedCurrentWeek: null,
          }),
        ),
      },
      leagueMembership: {
        create: vi.fn(async () => ({ id: "mem-new" })),
      },
      user: {
        findUnique: vi.fn(async () => ({ email })),
      },
      seasonParticipation: { create: participation },
    };
    transaction.mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));
    return tx;
  }

  it("writes the season and the creator's current-year row in one transaction", async () => {
    const tx = install("admin@example.com");

    const response = await post({ name: "Sunday League" });

    expect(response.status).toBe(200);
    expect(transaction).toHaveBeenCalledOnce();
    expect(tx.season.create).toHaveBeenCalledOnce();
    expect(tx.leagueMembership.create).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.create).toHaveBeenCalledWith({
      data: { leagueMembershipId: "mem-new", nflSeasonYear: 2025 },
    });
  });

  it("writes the season and no participation row when the creator is the superuser", async () => {
    const tx = install("ops@example.com");

    const response = await post({ name: "Sunday League" });

    expect(response.status).toBe(200);
    expect(transaction).toHaveBeenCalledOnce();
    expect(tx.season.create).toHaveBeenCalledOnce();
    expect(tx.leagueMembership.create).toHaveBeenCalledOnce();
    expect(tx.seasonParticipation.create).not.toHaveBeenCalled();
  });
});
