import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const checkSignInRateLimit = vi.hoisted(() => vi.fn(() => true));

vi.mock("@/lib/rate-limit", () => ({
  checkAdminNoteRateLimit: () => true,
  checkAvatarRateLimit: () => true,
  checkLeagueDeleteRateLimit: () => true,
  checkPasswordResetRateLimit: () => true,
  checkRegisterRateLimit: () => true,
  checkReportsRateLimit: () => true,
  checkSignInRateLimit,
}));

import { proxy } from "./proxy";

function post(pathname: string) {
  return proxy(
    new NextRequest(`http://localhost:3000${pathname}`, {
      method: "POST",
      headers: { "user-agent": "vitest" },
    }),
  );
}

describe("POST rate limit", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("puts league renewal on the same sign-in window as invitations", () => {
    post("/api/leagues/lg-1/renewal");
    post("/api/leagues/lg-1/renewal/");
    post("/api/leagues/lg-1/invitations");

    expect(checkSignInRateLimit).toHaveBeenCalledTimes(3);
  });

  it("does not use that window for another league subresource", () => {
    post("/api/leagues/lg-1/commentary");

    expect(checkSignInRateLimit).not.toHaveBeenCalled();
  });
});