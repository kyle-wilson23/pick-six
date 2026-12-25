import { config } from "dotenv";
import { existsSync } from "node:fs";

import { CommentaryRunStatus } from "@prisma/client";

import {
  formatCommentaryGrade,
  gradeCommentaryNote,
} from "../evals/commentary/assertions";
import type { CommentaryWeekViewRow } from "../src/lib/commentary/week-view";

for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) {
    config({ path: file, override: false });
  }
}

export type StoredCommentaryRun = {
  status: CommentaryRunStatus | string;
  sentences: string[];
} | null;

export type GradeStoredCommentaryResult = {
  ok: boolean;
  message: string;
};

export function parseGradeArgs(argv: string[]): {
  leagueId: string;
  year: number;
  week: number;
} {
  const args = argv.filter((arg) => arg !== "--");
  const [leagueId, yearRaw, weekRaw] = args;
  const year = Number(yearRaw);
  const week = Number(weekRaw);
  if (!leagueId || !Number.isInteger(year) || !Number.isInteger(week)) {
    throw new Error("usage: npm run grade:commentary -- <leagueId> <year> <week>");
  }
  return { leagueId, year, week };
}

/** Grade a stored Tuesday note. A missing run is a health signal; this never regenerates. */
export function gradeStoredCommentaryRun(
  run: StoredCommentaryRun,
  digest: { year: number; week: number },
  book?: CommentaryWeekViewRow[],
): GradeStoredCommentaryResult {
  if (run == null) {
    return {
      ok: false,
      message: "health: no stored commentary run for that league-year-week",
    };
  }
  if (run.status !== CommentaryRunStatus.COMPLETED && run.status !== "COMPLETED") {
    return {
      ok: false,
      message: `health: stored commentary run is ${run.status}, not COMPLETED`,
    };
  }
  if (run.sentences.length === 0) {
    return {
      ok: false,
      message: "health: completed commentary run stored no sentences",
    };
  }
  const grade = gradeCommentaryNote(run.sentences, {
    digestYear: digest.year,
    digestWeek: digest.week,
    book,
  });
  if (!grade.ok) {
    return { ok: false, message: `fail: ${formatCommentaryGrade(grade)}` };
  }
  return { ok: true, message: "pass" };
}

export async function loadStoredCommentaryRun(args: {
  leagueId: string;
  year: number;
  week: number;
}): Promise<StoredCommentaryRun> {
  const { prisma } = await import("../src/lib/db");
  return prisma.commentaryRun.findUnique({
    where: {
      leagueId_nflSeasonYear_weekNumber: {
        leagueId: args.leagueId,
        nflSeasonYear: args.year,
        weekNumber: args.week,
      },
    },
    select: { status: true, sentences: true },
  });
}

export async function loadStoredCommentaryBook(args: {
  leagueId: string;
  year: number;
  week: number;
}): Promise<CommentaryWeekViewRow[]> {
  const { loadCommentaryWeekView } = await import("../src/lib/commentary/week-view");
  return loadCommentaryWeekView({
    leagueId: args.leagueId,
    nflSeasonYear: args.year,
    weekNumber: args.week,
  });
}

/** Load the stored run and week-view book, then grade. This is the CLI path. */
export async function gradeStoredCommentaryCli(
  argv: string[],
): Promise<GradeStoredCommentaryResult> {
  const parsed = parseGradeArgs(argv);
  const run = await loadStoredCommentaryRun(parsed);
  const book = await loadStoredCommentaryBook(parsed);
  return gradeStoredCommentaryRun(run, { year: parsed.year, week: parsed.week }, book);
}

async function main(): Promise<void> {
  const result = await gradeStoredCommentaryCli(process.argv.slice(2));
  if (!result.ok) {
    console.error(result.message);
    process.exitCode = 1;
    return;
  }
  console.log(result.message);
}

const invokedDirectly = process.argv[1]?.includes("grade-stored-commentary");
if (invokedDirectly) {
  main()
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : "grade failed";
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
