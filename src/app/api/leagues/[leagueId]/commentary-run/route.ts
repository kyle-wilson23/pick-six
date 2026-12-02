/**
 * POST `/api/leagues/[leagueId]/commentary-run` — write the held weekly note.
 *
 * Superuser only. Calls the commentary runner for the admin page's current week.
 * Does not send the Tuesday digest or change its sent time.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { writeHeldCommentary } from "@/lib/commentary/write-held-commentary";
import { assertCookieSessionMutationOrigin } from "@/lib/cookie-session-mutation-csrf";
import { loadLeagueAccess } from "@/lib/league/get-league-access";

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
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in required" } },
      { status: 401 },
    );
  }

  const { leagueId } = await context.params;
  const access = await loadLeagueAccess(session.user.id, leagueId);
  if (!access?.isSuperuser) {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Superuser access required" } },
      { status: 403 },
    );
  }

  try {
    const written = await writeHeldCommentary({
      leagueId,
      viewerUserId: session.user.id,
    });
    if (!written.ok) {
      if (written.code === "NO_ACTIVE_WEEK") {
        return NextResponse.json(
          { error: { code: "NO_ACTIVE_WEEK", message: "No active week for the note" } },
          { status: 409 },
        );
      }
      const message =
        written.stopReason != null && written.stopReason.trim() !== ""
          ? written.stopReason
          : "Note was not stored";
      return NextResponse.json(
        { error: { code: "NOT_STORED", message } },
        { status: 409 },
      );
    }
    return NextResponse.json({
      nflSeasonYear: written.nflSeasonYear,
      weekNumber: written.weekNumber,
      status: written.status,
      sentences: written.sentences,
      stopReason: written.stopReason,
    });
  } catch (e) {
    console.error("POST /api/leagues/[leagueId]/commentary-run failed", e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 },
    );
  }
}
