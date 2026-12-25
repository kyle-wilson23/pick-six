import { createHash } from "node:crypto";

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  checkAdminNoteRateLimit,
  checkAvatarRateLimit,
  checkLeagueDeleteRateLimit,
  checkPasswordResetRateLimit,
  checkRegisterRateLimit,
  checkReportsRateLimit,
  checkSignInRateLimit,
} from "@/lib/rate-limit";

function rateLimitClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const fromForwarded = forwarded?.split(",")[0]?.trim();
  if (fromForwarded) {
    return fromForwarded;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) {
    return cf;
  }
  // Avoid a single global bucket when proxy headers are missing (common in local dev): partition by UA.
  const ua = request.headers.get("user-agent") ?? "";
  return `local:${createHash("sha256").update(ua).digest("hex").slice(0, 16)}`;
}

/**
 * POSTs that use a sliding-window rate limit in this proxy.
 * Forgot/reset use the dedicated `password-reset` bucket; others use `sign-in` (NFR12).
 */
const RATE_LIMITED_POST_PATHS = new Set([
  "/api/auth/callback/credentials",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/register",
  "/api/signup/invite",
  "/api/signup/invite/accept",
  "/api/leagues",
]);

const LEAGUE_INVITATIONS_POST = /^\/api\/leagues\/[^/]+\/invitations\/?$/;
const LEAGUE_RENEWAL_POST = /^\/api\/leagues\/[^/]+\/renewal\/?$/;
const LEAGUE_PRE_SEASON_INIT_POST = /^\/api\/leagues\/[^/]+\/pre-season-init\/?$/;
const LEAGUE_PICKS_POST = /^\/api\/leagues\/[^/]+\/picks\/?$/;
/** `DELETE /api/leagues/[leagueId]` only — not `/api/leagues/x/invitations` or other subresources. */
const LEAGUE_SINGLE_DELETE = /^\/api\/leagues\/[^/]+\/?$/;
const PROFILE_AVATAR = /^\/api\/profile\/avatar\/?$/;
const REPORTS_POST = /^\/api\/reports\/?$/;
/** Send only — must not match `.../email/admin-note-preview`. */
const LEAGUE_ADMIN_NOTE_SEND_POST = /^\/api\/leagues\/[^/]+\/email\/admin-note\/?$/;

function shouldRateLimitPost(pathname: string): boolean {
  if (RATE_LIMITED_POST_PATHS.has(pathname)) {
    return true;
  }
  return (
    LEAGUE_INVITATIONS_POST.test(pathname) ||
    LEAGUE_RENEWAL_POST.test(pathname) ||
    LEAGUE_PRE_SEASON_INIT_POST.test(pathname) ||
    LEAGUE_PICKS_POST.test(pathname)
  );
}

function checkPostRateLimit(pathname: string, clientKey: string): boolean {
  if (pathname === "/api/auth/forgot-password" || pathname === "/api/auth/reset-password") {
    return checkPasswordResetRateLimit(clientKey);
  }
  if (pathname === "/api/auth/register") {
    return checkRegisterRateLimit(clientKey);
  }
  return checkSignInRateLimit(clientKey);
}

/**
 * Sets `x-pathname` for matched routes (see `config.matcher`). `src/app/(app)/layout.tsx`
 * uses it for post-login `callbackUrl`. When adding authenticated pages under `(app)` whose
 * URL is not under `/dashboard` or `/leagues`, extend `matcher` accordingly.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);

  if (request.method === "POST" && shouldRateLimitPost(pathname)) {
    if (!checkPostRateLimit(pathname, rateLimitClientKey(request))) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429 },
      );
    }
  }

  if (
    (request.method === "POST" || request.method === "DELETE") &&
    PROFILE_AVATAR.test(pathname)
  ) {
    if (!checkAvatarRateLimit(rateLimitClientKey(request))) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429 },
      );
    }
  }

  if (request.method === "POST" && REPORTS_POST.test(pathname)) {
    if (!checkReportsRateLimit(rateLimitClientKey(request))) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429 },
      );
    }
  }

  if (request.method === "POST" && LEAGUE_ADMIN_NOTE_SEND_POST.test(pathname)) {
    if (!checkAdminNoteRateLimit(rateLimitClientKey(request))) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429 },
      );
    }
  }

  if (request.method === "DELETE" && LEAGUE_SINGLE_DELETE.test(pathname)) {
    if (!checkLeagueDeleteRateLimit(rateLimitClientKey(request))) {
      return NextResponse.json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429 },
      );
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    "/api/auth/callback/credentials",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/register",
    "/api/signup/invite",
    "/api/signup/invite/accept",
    "/api/leagues",
    "/api/leagues/:path*",
    "/api/profile/avatar",
    "/api/profile/avatar/",
    "/api/reports",
    "/api/reports/",
    "/home",
    "/home/:path*",
    "/dashboard",
    "/dashboard/:path*",
    "/my-leagues",
    "/my-leagues/:path*",
    "/leagues",
    "/leagues/:path*",
    "/profile",
    "/profile/:path*",
  ],
};
