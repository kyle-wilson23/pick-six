/**
 * POST `/api/leagues` — create league + current NFL season + creator **ADMIN** membership (Story 2.1).
 *
 * - **CSRF / same-origin:** JSON body is parsed first (per AC), then `assertCookieSessionMutationOrigin`.
 * - **Duplicate league name:** globally unique `leagues.name` → **409** `DUPLICATE_LEAGUE_NAME`
 *   (no tenant data in payload).
 */

import { LeagueMembershipRole, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { isSuperuserEmail } from "@/lib/auth/is-superuser";
import { assertCookieSessionMutationOrigin } from "@/lib/cookie-session-mutation-csrf";
import { prisma } from "@/lib/db";
import { allowTestLeagues } from "@/lib/league/allow-test-leagues";
import { createLeagueBodySchema } from "@/lib/league/create-league-body";
import {
  type AdministeredLeagueWithSeasonRow,
  listAdministeredLeaguesWithCurrentSeason,
} from "@/lib/league/list-administered-leagues";
import { getCurrentNflSeasonYear } from "@/lib/league/nfl-season";

function serializeAdminLeagueRow(row: AdministeredLeagueWithSeasonRow) {
  return {
    id: row.league.id,
    name: row.league.name,
    isTestLeague: row.league.isTestLeague,
    createdAt: row.league.createdAt.toISOString(),
    currentSeason: row.season
      ? {
          id: row.season.id,
          nflSeasonYear: row.season.nflSeasonYear,
          firstCompetitionWeek: row.season.firstCompetitionWeek,
          firstCompetitionWeekLockedAt: row.season.firstCompetitionWeekLockedAt?.toISOString() ?? null,
          preSeasonInitializedAt: row.season.preSeasonInitializedAt?.toISOString() ?? null,
          updatedAt: row.season.updatedAt.toISOString(),
        }
      : null,
  };
}

/**
 * GET `/api/leagues` — leagues the caller administers (Story 2.4). **ADMIN** memberships, or every league for the configured superuser.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in required" } },
      { status: 401 },
    );
  }

  const rows = await listAdministeredLeaguesWithCurrentSeason(session.user.id);
  return NextResponse.json({
    leagues: rows.map(serializeAdminLeagueRow),
  });
}

function isUniqueNameViolation(error: Prisma.PrismaClientKnownRequestError): boolean {
  if (error.code !== "P2002") {
    return false;
  }
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes("name");
  }
  return typeof target === "string" && target.includes("name");
}

export async function POST(request: NextRequest) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } },
      { status: 400 },
    );
  }

  const forbidden = assertCookieSessionMutationOrigin(request);
  if (forbidden) {
    return forbidden;
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in required" } },
      { status: 401 },
    );
  }

  const parsed = createLeagueBodySchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: first?.message ?? "Invalid request body",
        },
      },
      { status: 400 },
    );
  }

  const { name, firstCompetitionWeek, isTestLeague, simulationWeekCount } = parsed.data;

  if (isTestLeague && !allowTestLeagues()) {
    return NextResponse.json(
      {
        error: {
          code: "TEST_LEAGUES_DISABLED",
          message: "Test / rehearsal league creation is disabled on this deployment",
        },
      },
      { status: 403 },
    );
  }

  const nflSeasonYear = getCurrentNflSeasonYear();

  try {
    const { league, season } = await prisma.$transaction(async (tx) => {
      const leagueRow = await tx.league.create({
        data: { name, isTestLeague },
      });
      const seasonRow = await tx.season.create({
        data: {
          leagueId: leagueRow.id,
          nflSeasonYear,
          firstCompetitionWeek,
          // Production leagues must never persist simulation metadata (AC2 / AC8).
          simulationWeekCount: isTestLeague ? simulationWeekCount : null,
        },
      });
      const membership = await tx.leagueMembership.create({
        data: {
          userId: session.user.id,
          leagueId: leagueRow.id,
          role: LeagueMembershipRole.ADMIN,
        },
      });
      const creator = await tx.user.findUnique({
        where: { id: session.user.id },
        select: { email: true },
      });
      if (!isSuperuserEmail(creator?.email)) {
        await tx.seasonParticipation.create({
          data: {
            leagueMembershipId: membership.id,
            nflSeasonYear,
          },
        });
      }
      return { league: leagueRow, season: seasonRow };
    });

    return NextResponse.json({
      id: league.id,
      name: league.name,
      isTestLeague: league.isTestLeague,
      season: {
        id: season.id,
        nflSeasonYear: season.nflSeasonYear,
        firstCompetitionWeek: season.firstCompetitionWeek,
        firstCompetitionWeekLockedAt: season.firstCompetitionWeekLockedAt?.toISOString() ?? null,
        simulationWeekCount: season.simulationWeekCount,
        simulatedCurrentWeek: season.simulatedCurrentWeek,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && isUniqueNameViolation(e)) {
      return NextResponse.json(
        {
          error: {
            code: "DUPLICATE_LEAGUE_NAME",
            message: "A league with this name already exists",
          },
        },
        { status: 409 },
      );
    }
    console.error("POST /api/leagues failed", e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 },
    );
  }
}
