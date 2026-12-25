import { describe, expect, it } from "vitest";

import { runPrismaEnv } from "./prisma-env.cjs";

type SpawnCall = { command: string; args: string[] };

function fakeNpx(migrateStatus: number) {
  const calls: SpawnCall[] = [];
  const spawn = (command: string, args: string[] = []) => {
    const recorded = { command, args: [...args] };
    calls.push(recorded);
    const isBackfill = args.some((arg) => arg.includes("run-season-participation-backfill.cjs"));
    const isGenerate = args[0] === "prisma" && args[1] === "generate" && args.length === 2;
    if (isBackfill || isGenerate) {
      return { status: 0 };
    }
    return { status: migrateStatus };
  };
  return { calls, spawn };
}

function backfillIndex(calls: SpawnCall[]) {
  return calls.findIndex((call) =>
    call.args.some((arg) => arg.includes("run-season-participation-backfill.cjs")),
  );
}

describe("prisma-env season participation backfill", () => {
  it("spawns the backfill only after migrate dev or migrate deploy exits 0", () => {
    const cases: Array<{ args: string[]; status: number; spawns: boolean }> = [
      { args: ["migrate", "dev"], status: 0, spawns: true },
      { args: ["migrate", "deploy"], status: 0, spawns: true },
      { args: ["migrate", "dev"], status: 1, spawns: false },
      { args: ["migrate", "deploy"], status: 2, spawns: false },
      { args: ["generate"], status: 0, spawns: false },
      { args: ["migrate", "dev", "--help"], status: 0, spawns: false },
      { args: ["migrate", "dev", "--create-only"], status: 0, spawns: false },
    ];

    for (const scenario of cases) {
      const { calls, spawn } = fakeNpx(scenario.status);
      runPrismaEnv(scenario.args, spawn);
      const index = backfillIndex(calls);
      if (scenario.spawns) {
        expect(index).toBeGreaterThan(0);
        expect(calls[0]).toEqual({ command: "npx", args: ["prisma", ...scenario.args] });
      } else {
        expect(index).toBe(-1);
      }
    }
  });
});