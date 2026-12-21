/**
 * PATCH `/api/leagues/[leagueId]` — rename a league (Story 14.1).
 * DELETE `/api/leagues/[leagueId]` — permanently delete a league (FR61, Story 2.8).
 *
 * PATCH order matches commentary: parse JSON, Zod, CSRF, `auth()`, admin gate.
 * PATCH updates `League.name` only. The unique constraint is the race lock.
 * PATCH success is **200** `{ name }`.
 *
 * - **CSRF / same-origin:** `assertCookieSessionMutationOrigin` before `auth()` (NFR15); no body on DELETE.
 * - **DELETE response:** **204 No Content** on success (empty body).
 * - **Idempotency:** second delete (or unknown id) returns **404** `LEAGUE_NOT_FOUND`, not 500.
 * - **Rate limiting:** `src/proxy.ts` applies a stricter sliding window to **DELETE** on this path
 *   (5 / 15 min per client key — see `checkLeagueDeleteRateLimit`); same JSON **429** shape as other limits.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { auth } from "@/lib/auth";
import { isSuperuserEmail } from "@/lib/auth/is-superuser";
import { assertCookieSessionMutationOrigin } from "@/lib/cookie-session-mutation-csrf";
import { prisma } from "@/lib/db";
import { authorizeLeagueDelete } from "@/lib/league/delete-league-authorization";
import { loadLeagueAccess } from "@/lib/league/get-league-access";
import { patchLeagueNameBodySchema } from "@/lib/league/patch-league-name-body";
import { forbiddenAdminJson, requireLeagueAdminAccess } from "@/lib/league/require-league-admin";
import { handlePostTestLeagueDeleteFixtureCleanup } from "@/lib/nfl/cleanup-rehearsal-fixtures";

async function readJsonObject(request: NextRequest): Promise<{ ok: true; value: unknown } | { ok: false }> {
  const text = await request.text();
  if (!text.trim()) {
    return { ok: true, value: {} };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function fieldListIncludesName(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((field) => typeof field === "string" && field.replaceAll('"', "").includes("name"));
  }
  return typeof value === "string" && value.replaceAll('"', "").includes("name");
}

function constraintFields(constraint: unknown): unknown {
  if (typeof constraint !== "object" || constraint === null) {
    return undefined;
  }
  if ("fields" in constraint) {
    return (constraint as { fields?: unknown }).fields;
  }
  if ("index" in constraint) {
    return (constraint as { index?: unknown }).index;
  }
  return undefined;
}

/** Duck-type P2002 — live driver-adapter errors have `meta.driverAdapterError`, not `meta.target`. */
function isUniqueNameViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  if ((error as { code?: unknown }).code !== "P2002") {
    return false;
  }
  const meta = (error as { meta?: unknown }).meta;
  if (typeof meta !== "object" || meta === null) {
    return false;
  }
  if (fieldListIncludesName((meta as { target?: unknown }).target)) {
    return true;
  }
  const adapterError = (meta as { driverAdapterError?: unknown }).driverAdapterError;
  if (typeof adapterError !== "object" || adapterError === null) {
    return false;
  }
  const cause =
    "cause" in adapterError ? (adapterError as { cause?: unknown }).cause : adapterError;
  if (typeof cause !== "object" || cause === null) {
    return false;
  }
  return fieldListIncludesName(constraintFields((cause as { constraint?: unknown }).constraint));
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> },
) {
  const bodyRead = await readJsonObject(request);
  if (!bodyRead.ok) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Invalid JSON body" } },
      { status: 400 },
    );
  }

  const parsed = patchLeagueNameBodySchema.safeParse(bodyRead.value);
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

  const access = await requireLeagueAdminAccess(session.user.id, leagueId);
  if (!access) {
    return forbiddenAdminJson();
  }

  try {
    const updated = await prisma.league.update({
      where: { id: leagueId },
      data: { name: parsed.data.name },
      select: { name: true },
    });

    return NextResponse.json({ name: updated.name });
  } catch (e) {
    if (isUniqueNameViolation(e)) {
      return NextResponse.json(
        {
          error: {
            code: "DUPLICATE_LEAGUE_NAME",
            message: "Another league already has this name.",
          },
        },
        { status: 409 },
      );
    }
    console.error("PATCH /api/leagues/[leagueId] failed", e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 },
    );
  }
}

export async function DELETE(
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

  const [league, membership, user] = await Promise.all([
    prisma.league.findUnique({
      where: { id: leagueId },
      select: { id: true, isTestLeague: true },
    }),
    prisma.leagueMembership.findUnique({
      where: {
        userId_leagueId: { userId: session.user.id, leagueId },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { email: true },
    }),
  ]);

  const decision = authorizeLeagueDelete({
    leagueExists: league !== null,
    membership,
    isSuperuser: isSuperuserEmail(user?.email),
  });

  if (decision.outcome === "league_not_found") {
    return NextResponse.json(
      { error: { code: "LEAGUE_NOT_FOUND", message: "League not found" } },
      { status: 404 },
    );
  }

  if (decision.outcome === "forbidden") {
    return NextResponse.json(
      { error: { code: "FORBIDDEN", message: "Admin access required for this league" } },
      { status: 403 },
    );
  }

  if (!isSuperuserEmail(user?.email)) {
    const access = await loadLeagueAccess(session.user.id, leagueId);
    if (!access?.isAdmin || !access.hasCurrentSeasonParticipation) {
      return NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Admin access required for this league" } },
        { status: 403 },
      );
    }
  }

  // Narrowed by authorizeLeagueDelete → not league_not_found; TS does not track that.
  const wasTestLeague = league!.isTestLeague;

  try {
    const deleted = await prisma.league.deleteMany({ where: { id: leagueId } });
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: { code: "LEAGUE_NOT_FOUND", message: "League not found" } },
        { status: 404 },
      );
    }
  } catch (e) {
    console.error("DELETE /api/leagues/[leagueId] failed", e);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } },
      { status: 500 },
    );
  }

  console.info(
    JSON.stringify({
      action: "league_deleted",
      leagueId,
      actorUserId: session.user.id,
      timestamp: new Date().toISOString(),
    }),
  );

  if (!wasTestLeague) {
    return new NextResponse(null, { status: 204 });
  }

  const fixtureOutcome = await handlePostTestLeagueDeleteFixtureCleanup(prisma, {
    actorUserId: session.user.id,
    leagueId,
  });

  if (fixtureOutcome.outcome === "cleanup_failed") {
    return NextResponse.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message:
            "The league was deleted, but rehearsal fixture cleanup failed. Contact support or retry cleanup.",
        },
      },
      { status: 500 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
