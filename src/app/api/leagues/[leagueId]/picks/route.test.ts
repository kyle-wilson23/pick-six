import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const loadLeagueAccess = vi.hoisted(() => vi.fn());
const buildLeaguePicksWeekView = vi.hoisted(() => vi.fn());
const transaction = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/get-league-access", () => ({ loadLeagueAccess }));
vi.mock("@/lib/picks/build-league-picks-week-view", () => ({ buildLeaguePicksWeekView }));
vi.mock("@/lib/db", () => ({
  prisma: {
    $transaction: transaction,
  },
}));

import { GET, POST } from "./route";

const LEAGUE_ID = "lg-1";

function post() {
  return POST(
    new NextRequest(`http://localhost:3000/api/leagues/${LEAGUE_ID}/picks`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
      body: JSON.stringify({ teamId: "team-1", nflWeekNumber: 1 }),
    }),
    { params: Promise.resolve({ leagueId: LEAGUE_ID }) },
  );
}

describe("picks API for a returning member who has not accepted", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("GET 404s when the week view refuses current-season access", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    buildLeaguePicksWeekView.mockResolvedValue({
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "League not found",
    });

    const response = await GET(
      new NextRequest(`http://localhost:3000/api/leagues/${LEAGUE_ID}/picks?weekNumber=1`),
      { params: Promise.resolve({ leagueId: LEAGUE_ID }) },
    );

    expect(response.status).toBe(404);
  });

  it("POST keeps the existing not-a-participant refusal", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    loadLeagueAccess.mockResolvedValue({
      membership: { id: "mem-1", role: "MEMBER", userId: "user-1", leagueId: LEAGUE_ID },
      isParticipant: true,
      hasCurrentSeasonParticipation: false,
    });

    const response = await post();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toMatchObject({
      code: "FORBIDDEN",
      message: "League membership as a participant (admin or member) is required to save picks",
    });
  });

  it("POST lets an accepted member past the participant refusal", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    loadLeagueAccess.mockResolvedValue({
      membership: { id: "mem-1", role: "MEMBER", userId: "user-1", leagueId: LEAGUE_ID },
      isParticipant: true,
      hasCurrentSeasonParticipation: true,
    });
    transaction.mockResolvedValue({
      type: "err",
      status: 404,
      code: "SEASON_NOT_FOUND",
      message: "No season exists for this league and the current NFL season year",
    });

    const response = await post();
    const body = await response.json();

    expect(response.status).not.toBe(403);
    expect(body.error?.code).not.toBe("FORBIDDEN");
    expect(transaction).toHaveBeenCalled();
  });
});
