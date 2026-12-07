/**
 * POST `/api/leagues/[leagueId]/renewal` — open the next season and invite the ended year.
 *
 * Auth matches invitations: origin, session, league admin. No JSON body.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { assertCookieSessionMutationOrigin } from "@/lib/cookie-session-mutation-csrf";
import { renewLeague } from "@/lib/league/renew-league";
import {
  forbiddenAdminJson,
  requireLeagueAdminAccess,
  unauthenticatedJson,
} from "@/lib/league/require-league-admin";

/** Keep the isolate alive while invitation sends finish (Hobby ceiling). */
export const maxDuration = 300;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> },
) {
  const forbidden = assertCookieSessionMutationOrigin(request);
  if (forbidden) {
    return forbidden;
  }

  const session = await auth();
  if (!session?.user?.id) {
    return unauthenticatedJson();
  }

  const { leagueId } = await context.params;
  const access = await requireLeagueAdminAccess(session.user.id, leagueId);
  if (!access) {
    return forbiddenAdminJson();
  }

  try {
    const result = await renewLeague(leagueId);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: "SEASON_NOT_OVER", message: "This season is not over" } },
        { status: 409 },
      );
    }
    return NextResponse.json({
      created: result.created,
      sent: result.sent,
      failed: result.failed,
    });
  } catch (error) {
    console.error("POST /api/leagues/[leagueId]/renewal failed", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 },
    );
  }
}
