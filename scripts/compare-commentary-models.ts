import { config } from "dotenv";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { CommentaryRunStatus } from "@prisma/client";

import {
  formatCommentaryGrade,
  gradeCommentaryNote,
} from "../evals/commentary/assertions";
import type { CommentaryReasoningEffort } from "../src/lib/commentary/commentary-config";

for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) {
    config({ path: file, override: false });
  }
}

export const COMMENTARY_COMPARE_ARMS = [
  {
    id: "mini",
    modelId: "openai/gpt-4.1-mini",
    reasoningEffort: null,
    inputUsdPerMillion: "0.40",
    outputUsdPerMillion: "1.60",
  },
  {
    id: "luna-none",
    modelId: "openai/gpt-6-luna",
    reasoningEffort: "none",
    inputUsdPerMillion: "0.10",
    outputUsdPerMillion: "0.50",
  },
  {
    id: "luna-medium",
    modelId: "openai/gpt-6-luna",
    reasoningEffort: "medium",
    inputUsdPerMillion: "0.10",
    outputUsdPerMillion: "0.50",
  },
] as const;

export type CommentaryCompareArm = (typeof COMMENTARY_COMPARE_ARMS)[number];

export type CompareCommentaryArgs = {
  mode: "preflight" | "run";
  leagueId: string;
  year: number | null;
  week: number | null;
  outPath: string;
};

const DEFAULT_OUT =
  "_bmad-output/planning-artifacts/research/technical-commentary-ceiling-and-model-selection-2026-12-25/imports/model-comparison.json";

export function parseCompareArgs(argv: string[]): CompareCommentaryArgs {
  const args = argv.filter((arg) => arg !== "--");
  const mode = args.includes("--run") ? "run" : "preflight";
  const leagueId = flagValue(args, "--league");
  const yearRaw = flagValue(args, "--year");
  const weekRaw = flagValue(args, "--week");
  const outPath = flagValue(args, "--out") ?? DEFAULT_OUT;
  if (!leagueId) {
    throw new Error(
      "usage: npm run compare:commentary -- --league <leagueId> [--year <year> --week <week>] [--preflight|--run]",
    );
  }
  const year = yearRaw == null ? null : Number(yearRaw);
  const week = weekRaw == null ? null : Number(weekRaw);
  if ((yearRaw != null && !Number.isInteger(year)) || (weekRaw != null && !Number.isInteger(week))) {
    throw new Error("year and week must be integers");
  }
  if ((year == null) !== (week == null)) {
    throw new Error("pass both --year and --week, or neither");
  }
  return { mode, leagueId, year, week, outPath };
}

function flagValue(args: string[], flag: string): string | null {
  const index = args.indexOf(flag);
  if (index === -1) return null;
  const value = args[index + 1];
  if (value == null || value.startsWith("--")) {
    throw new Error(`missing value for ${flag}`);
  }
  return value;
}

export function databaseHost(url: string | undefined): string | null {
  if (url == null || url.trim() === "") return null;
  try {
    return new URL(url).host;
  } catch {
    return "unparseable";
  }
}

export function missingGatewayEnv(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return ["AI_GATEWAY_API_KEY"].filter((key) => (env[key] ?? "").trim() === "");
}

function applyArmEnv(arm: CommentaryCompareArm): void {
  process.env.COMMENTARY_MODEL_ID = arm.modelId;
  process.env.COMMENTARY_INPUT_USD_PER_MILLION = arm.inputUsdPerMillion;
  process.env.COMMENTARY_OUTPUT_USD_PER_MILLION = arm.outputUsdPerMillion;
  if (arm.reasoningEffort == null) {
    delete process.env.COMMENTARY_REASONING_EFFORT;
  } else {
    process.env.COMMENTARY_REASONING_EFFORT = arm.reasoningEffort;
  }
}

export type ComparePreflight = {
  databaseHost: string | null;
  leagueId: string;
  leagueName: string;
  commentaryEnabled: boolean;
  commentaryDebug: boolean;
  ceilingUsd: string;
  year: number;
  week: number;
  bookRows: number;
  storedStatus: string | null;
  storedSentences: string[];
  missingGatewayEnv: string[];
  arms: Array<{
    id: string;
    modelId: string;
    reasoningEffort: CommentaryReasoningEffort | null;
    inputUsdPerMillion: string;
    outputUsdPerMillion: string;
  }>;
};

async function resolveDigestWeek(args: {
  leagueId: string;
  year: number | null;
  week: number | null;
}): Promise<{ year: number; week: number }> {
  if (args.year != null && args.week != null) {
    return { year: args.year, week: args.week };
  }
  const { prisma } = await import("../src/lib/db");
  const latest = await prisma.commentaryRun.findFirst({
    where: { leagueId: args.leagueId, status: CommentaryRunStatus.COMPLETED },
    orderBy: [{ nflSeasonYear: "desc" }, { weekNumber: "desc" }],
    select: { nflSeasonYear: true, weekNumber: true },
  });
  if (latest == null) {
    throw new Error("no completed commentary run found; pass --year and --week");
  }
  return { year: latest.nflSeasonYear, week: latest.weekNumber };
}

export async function loadComparePreflight(
  args: CompareCommentaryArgs,
): Promise<ComparePreflight> {
  const { prisma } = await import("../src/lib/db");
  const { loadCommentaryWeekView } = await import("../src/lib/commentary/week-view");
  const digest = await resolveDigestWeek(args);
  const league = await prisma.league.findUnique({
    where: { id: args.leagueId },
    select: {
      name: true,
      commentaryEnabled: true,
      commentaryDebug: true,
      commentaryWeeklyCeilingUsd: true,
    },
  });
  if (league == null) {
    throw new Error("league not found");
  }
  const [book, stored] = await Promise.all([
    loadCommentaryWeekView({
      leagueId: args.leagueId,
      nflSeasonYear: digest.year,
      weekNumber: digest.week,
    }),
    prisma.commentaryRun.findUnique({
      where: {
        leagueId_nflSeasonYear_weekNumber: {
          leagueId: args.leagueId,
          nflSeasonYear: digest.year,
          weekNumber: digest.week,
        },
      },
      select: { status: true, sentences: true },
    }),
  ]);
  return {
    databaseHost: databaseHost(process.env.DATABASE_URL ?? process.env.DIRECT_URL),
    leagueId: args.leagueId,
    leagueName: league.name,
    commentaryEnabled: league.commentaryEnabled,
    commentaryDebug: league.commentaryDebug,
    ceilingUsd: league.commentaryWeeklyCeilingUsd.toString(),
    year: digest.year,
    week: digest.week,
    bookRows: book.length,
    storedStatus: stored?.status ?? null,
    storedSentences: stored?.sentences ?? [],
    missingGatewayEnv: missingGatewayEnv(),
    arms: COMMENTARY_COMPARE_ARMS.map((arm) => ({ ...arm })),
  };
}

function assertReadyToRun(preflight: ComparePreflight): void {
  if (!preflight.commentaryDebug) {
    throw new Error("commentary comparison needs the league hold on");
  }
  if (preflight.bookRows === 0) {
    throw new Error("commentary book is empty");
  }
  if (preflight.missingGatewayEnv.length > 0) {
    throw new Error(`missing ${preflight.missingGatewayEnv.join(", ")}`);
  }
}

export async function runCompareCommentary(
  args: CompareCommentaryArgs,
): Promise<{ preflight: ComparePreflight; reportPath: string | null }> {
  const preflight = await loadComparePreflight(args);
  if (args.mode === "preflight") {
    return { preflight, reportPath: null };
  }
  assertReadyToRun(preflight);

  const { loadCommentaryWeekView } = await import("../src/lib/commentary/week-view");
  const { runCommentaryComparisonPass } = await import("../src/lib/commentary/run-commentary");
  const { prisma } = await import("../src/lib/db");
  const book = await loadCommentaryWeekView({
    leagueId: args.leagueId,
    nflSeasonYear: preflight.year,
    weekNumber: preflight.week,
  });
  const storedBefore = await prisma.commentaryRun.findUnique({
    where: {
      leagueId_nflSeasonYear_weekNumber: {
        leagueId: args.leagueId,
        nflSeasonYear: preflight.year,
        weekNumber: preflight.week,
      },
    },
    select: { status: true, sentences: true, spendUsd: true, stopReason: true },
  });

  const results = [];
  for (const arm of COMMENTARY_COMPARE_ARMS) {
    applyArmEnv(arm);
    const pass = await runCommentaryComparisonPass({
      leagueId: args.leagueId,
      nflSeasonYear: preflight.year,
      weekNumber: preflight.week,
    });
    const grade = gradeCommentaryNote(pass.sentences, {
      digestYear: preflight.year,
      digestWeek: preflight.week,
      book,
    });
    results.push({
      arm: arm.id,
      modelId: arm.modelId,
      reasoningEffort: arm.reasoningEffort,
      outcome: pass.outcome,
      stopReason: pass.stopReason,
      spendUsd: pass.spendUsd,
      callCount: pass.callCount,
      sentences: pass.sentences,
      grade: grade.ok ? "pass" : `fail: ${formatCommentaryGrade(grade)}`,
    });
  }

  const storedAfter = await prisma.commentaryRun.findUnique({
    where: {
      leagueId_nflSeasonYear_weekNumber: {
        leagueId: args.leagueId,
        nflSeasonYear: preflight.year,
        weekNumber: preflight.week,
      },
    },
    select: { status: true, sentences: true, spendUsd: true, stopReason: true },
  });
  const storedUnchanged =
    JSON.stringify(storedBefore) ===
    JSON.stringify(
      storedAfter == null
        ? null
        : {
            ...storedAfter,
            spendUsd: storedAfter.spendUsd,
          },
    );

  const report = {
    ranAt: new Date().toISOString(),
    preflight,
    storedUnchanged,
    results,
  };
  mkdirSync(dirname(args.outPath), { recursive: true });
  writeFileSync(args.outPath, `${JSON.stringify(report, null, 2)}\n`);
  if (!storedUnchanged) {
    throw new Error("stored commentary run changed during comparison");
  }
  return { preflight, reportPath: args.outPath };
}

function printPreflight(preflight: ComparePreflight): void {
  console.log(`database host: ${preflight.databaseHost ?? "missing"}`);
  console.log(`league: ${preflight.leagueName} (${preflight.leagueId})`);
  console.log(`hold: ${preflight.commentaryDebug ? "on" : "off"}`);
  console.log(`ceiling: $${preflight.ceilingUsd}`);
  console.log(`digest: ${preflight.year} week ${preflight.week}`);
  console.log(`book rows: ${preflight.bookRows}`);
  console.log(`stored status: ${preflight.storedStatus ?? "none"}`);
  console.log(
    `gateway key: ${preflight.missingGatewayEnv.length === 0 ? "present" : "missing"}`,
  );
  for (const arm of preflight.arms) {
    const effort = arm.reasoningEffort ?? "unset";
    console.log(
      `arm ${arm.id}: ${arm.modelId} effort ${effort} prices ${arm.inputUsdPerMillion}/${arm.outputUsdPerMillion}`,
    );
  }
}

async function main(): Promise<void> {
  const parsed = parseCompareArgs(process.argv.slice(2));
  const result = await runCompareCommentary(parsed);
  printPreflight(result.preflight);
  if (parsed.mode === "preflight") {
    console.log("preflight only; no model calls");
    return;
  }
  console.log(`wrote ${result.reportPath}`);
}

const invokedDirectly = process.argv[1]?.includes("compare-commentary-models");
if (invokedDirectly) {
  main()
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "comparison failed";
      console.error(message);
      process.exitCode = 1;
    })
    .finally(async () => {
      try {
        const { prisma } = await import("../src/lib/db");
        await prisma.$disconnect();
      } catch {
        // The process is already exiting.
      }
    });
}
