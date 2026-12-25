import { describe, expect, it } from "vitest";

import { LEAGUE_NAME_MAX_LENGTH } from "./create-league-body";
import { patchLeagueNameBodySchema } from "./patch-league-name-body";

describe("patchLeagueNameBodySchema", () => {
  it("trims a valid name", () => {
    const parsed = patchLeagueNameBodySchema.safeParse({ name: "  Sunday League  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({ name: "Sunday League" });
    }
  });

  it("rejects a blank or whitespace-only name", () => {
    const empty = patchLeagueNameBodySchema.safeParse({ name: "" });
    expect(empty.success).toBe(false);
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toBe("Enter a league name.");
    }

    const whitespace = patchLeagueNameBodySchema.safeParse({ name: "   " });
    expect(whitespace.success).toBe(false);
    if (!whitespace.success) {
      expect(whitespace.error.issues[0]?.message).toBe("Enter a league name.");
    }
  });

  it("rejects a name longer than LEAGUE_NAME_MAX_LENGTH", () => {
    expect(
      patchLeagueNameBodySchema.safeParse({ name: "x".repeat(LEAGUE_NAME_MAX_LENGTH) }).success,
    ).toBe(true);
    expect(
      patchLeagueNameBodySchema.safeParse({ name: "x".repeat(LEAGUE_NAME_MAX_LENGTH + 1) }).success,
    ).toBe(false);
  });

  it("rejects extra keys, missing name, and non-strings", () => {
    expect(patchLeagueNameBodySchema.safeParse({ name: "Office", extra: 1 }).success).toBe(false);
    expect(patchLeagueNameBodySchema.safeParse({}).success).toBe(false);
    expect(patchLeagueNameBodySchema.safeParse({ name: 1 }).success).toBe(false);
    expect(patchLeagueNameBodySchema.safeParse({ name: null }).success).toBe(false);
  });
});
