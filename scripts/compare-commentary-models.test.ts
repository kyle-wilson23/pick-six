import { describe, expect, it } from "vitest";

import {
  COMMENTARY_COMPARE_ARMS,
  databaseHost,
  missingGatewayEnv,
  parseCompareArgs,
} from "./compare-commentary-models";

describe("parseCompareArgs", () => {
  it("defaults to preflight and requires a league", () => {
    expect(parseCompareArgs(["--league", "league-1"])).toMatchObject({
      mode: "preflight",
      leagueId: "league-1",
      year: null,
      week: null,
    });
    expect(() => parseCompareArgs([])).toThrow(/--league/);
  });

  it("reads a live run with an explicit digest week", () => {
    expect(
      parseCompareArgs(["--run", "--league", "league-1", "--year", "2026", "--week", "16"]),
    ).toMatchObject({
      mode: "run",
      leagueId: "league-1",
      year: 2026,
      week: 16,
    });
  });
});

describe("comparison arms", () => {
  it("compares mini with Luna at none and medium", () => {
    expect(COMMENTARY_COMPARE_ARMS.map((arm) => arm.id)).toEqual([
      "mini",
      "luna-none",
      "luna-medium",
    ]);
    expect(COMMENTARY_COMPARE_ARMS[1]?.reasoningEffort).toBe("none");
    expect(COMMENTARY_COMPARE_ARMS[2]?.reasoningEffort).toBe("medium");
  });
});

describe("preflight helpers", () => {
  it("prints only the database host", () => {
    expect(databaseHost("postgresql://user:secret@db.example:5432/neondb")).toBe(
      "db.example:5432",
    );
  });

  it("reports a missing gateway key", () => {
    expect(missingGatewayEnv({})).toEqual(["AI_GATEWAY_API_KEY"]);
    expect(missingGatewayEnv({ AI_GATEWAY_API_KEY: " key " })).toEqual([]);
  });
});
