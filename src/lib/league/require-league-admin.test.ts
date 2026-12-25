import { beforeEach, describe, expect, it, vi } from "vitest";

const loadLeagueAccess = vi.hoisted(() => vi.fn());

vi.mock("@/lib/league/get-league-access", async () => {
  const actual = await vi.importActual<typeof import("@/lib/league/get-league-access")>(
    "@/lib/league/get-league-access",
  );
  return { ...actual, loadLeagueAccess };
});

import { requireLeagueAdminAccess } from "./require-league-admin";

describe("requireLeagueAdminAccess", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refuses an admin without current-season participation", async () => {
    loadLeagueAccess.mockResolvedValue({
      membership: { id: "mem-1" },
      isAdmin: true,
      isSuperuser: false,
      hasCurrentSeasonParticipation: false,
    });

    await expect(requireLeagueAdminAccess("user-1", "lg-1")).resolves.toBeNull();
  });
});
