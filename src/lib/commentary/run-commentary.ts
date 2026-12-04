import "server-only";

import { generateText, Output } from "ai";
import { CommentaryRunStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

import { confirmCommentaryLines } from "./checker";
import { readCommentaryConfig } from "./commentary-config";
import { digestCommentarySentences } from "./digest-sentences";
import { ensureLeaguePersons } from "./ensure-league-persons";
import { commentaryLineListSchema, type CommentaryLine } from "./line-schema";
import { QUIET_WEEK_SENTENCE } from "./quiet-week";
import { addCallSpend, type CallTokenUsage } from "./spend";
import { loadCommentaryWeekView, type CommentaryWeekViewRow } from "./week-view";

const CONFIRMED_LINE_CAP = 3;

export type CommentaryRunResult = {
  sentences: string[];
};

type RunKey = {
  leagueId: string;
  nflSeasonYear: number;
  weekNumber: number;
};

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2002";
}

function pricedUsage(
  usage: { inputTokens?: number; outputTokens?: number } | undefined,
): CallTokenUsage | null {
  if (usage?.inputTokens == null || usage.outputTokens == null) return null;
  if (!Number.isFinite(usage.inputTokens) || !Number.isFinite(usage.outputTokens)) return null;
  if (usage.inputTokens < 0 || usage.outputTokens < 0) return null;
  return { inputTokens: usage.inputTokens, outputTokens: usage.outputTokens };
}

function stopReasonFor(error: unknown): string {
  if (error instanceof Error && error.message.trim() !== "") return error.message;
  return "model call failed";
}

const VOICE_SAMPLES = [
  "Troy Wefers won 16 weeks in a row to open 2024, weeks 1 through 16. Week 1 was a 2-point win on NE. He finished with 18 points, the highest total in 2021–2025.",
  "In 2022 week 10, four players scored 2 points on WAS. That is the only week in 2021–2025 with four 2-point results.",
  "Webster Steele picked TB in week 13 in 2022, 2023, and 2024, and won each time.",
  "In week 8, Webster Steele scored 2 points on TB in 2022, 2023, and 2024.",
] as const;

const REJECTED_SINGLE_RESULT = "Webster Steele won in 2024 week 13 on TB for 1 point.";

function namedSentences(heading: string, sentences: readonly string[]): string {
  const lines = sentences
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence !== "");
  if (lines.length === 0) return `${heading}\nnone.`;
  return [heading, ...lines.map((sentence) => `- ${sentence}`)].join("\n");
}

function commentaryPrompt(args: {
  rows: CommentaryWeekViewRow[];
  digestYear: number;
  digestWeek: number;
  alreadySaid: readonly string[];
  kept: readonly string[];
  dropped: readonly string[];
}): string {
  const rows = args.rows.filter((row) => row.year !== args.digestYear);
  return [
    "Each line needs the sentence plus personId, year, week, outcome, points, and team. Copy those cells from these rows. Copy teamAbbreviation into team.",
    "Use only these rows.",
    `The current season is ${args.digestYear}. The digest week is ${args.digestWeek}.`,
    `Do not write about ${args.digestYear}. That year is context, not a line.`,
    "Prefer the digest week in earlier years. A past-season streak, a season high or low, or another pattern may cite a different week.",
    "Name only years present in these rows.",
    'Write "1 point" or "2 points."',
    "The three kept sentences use different shapes. Do not write three sentences that share a shape.",
    "A worthwhile line is one of: a streak with its weeks; a season point total that is the high or the low in the loaded years; several people scoring 2 on the same team in one week; the same person, team, and week across named years; who has the most 2-point weeks; a year with no 2-point week, beside the other years' counts; a bad season of real picks; a repeated team-and-week with mixed results. A week with no team can be included when its count is stated.",
    "Whether a line is the only or the highest is your reading of the rows.",
    "These samples are voice only. The names in them are not rows.",
    "Do not copy a sample sentence unless the rows show that event.",
    ...VOICE_SAMPLES,
    `Rejected: "${REJECTED_SINGLE_RESULT}"`,
    'Do not write "X won in YEAR week N playing for TEAM with P points."',
    namedSentences("Already said for this league:", args.alreadySaid),
    namedSentences("Kept this run:", args.kept),
    namedSentences("Dropped this run:", args.dropped),
    "Rows:",
    JSON.stringify(rows),
  ].join("\n\n");
}

async function earlierKeptSentences(leagueId: string, currentRunId: string): Promise<string[]> {
  const runs = await prisma.commentaryRun.findMany({
    where: { leagueId, id: { not: currentRunId }, status: CommentaryRunStatus.COMPLETED },
    orderBy: [{ nflSeasonYear: "asc" }, { weekNumber: "asc" }],
    select: { sentences: true },
  });
  const said: string[] = [];
  for (const earlier of runs) {
    for (const sentence of earlier.sentences) {
      if (sentence === QUIET_WEEK_SENTENCE || sentence.trim() === "") continue;
      if (said.includes(sentence)) continue;
      said.push(sentence);
    }
  }
  return said;
}

async function finishStopped(
  id: string,
  stopReason: string,
  spendUsd: Prisma.Decimal,
  sentences: string[],
): Promise<CommentaryRunResult> {
  const run = await prisma.commentaryRun.update({
    where: { id },
    data: {
      status: CommentaryRunStatus.STOPPED,
      stopReason,
      spendUsd,
      sentences,
    },
  });
  return { sentences: digestCommentarySentences(run) };
}

async function handleExisting(run: {
  id: string;
  status: CommentaryRunStatus;
  sentences: string[];
}): Promise<CommentaryRunResult> {
  if (run.status === CommentaryRunStatus.STARTED) {
    const stopped = await prisma.commentaryRun.update({
      where: { id: run.id },
      data: {
        status: CommentaryRunStatus.STOPPED,
        stopReason: "unfinished run",
      },
    });
    return { sentences: digestCommentarySentences(stopped) };
  }
  return { sentences: digestCommentarySentences(run) };
}

export async function runCommentary(args: RunKey): Promise<CommentaryRunResult> {
  await ensureLeaguePersons(args.leagueId);

  const existing = await prisma.commentaryRun.findUnique({
    where: {
      leagueId_nflSeasonYear_weekNumber: {
        leagueId: args.leagueId,
        nflSeasonYear: args.nflSeasonYear,
        weekNumber: args.weekNumber,
      },
    },
  });
  if (existing) return handleExisting(existing);

  const config = readCommentaryConfig();
  if (!config.callable) {
    try {
      await prisma.commentaryRun.create({
        data: {
          leagueId: args.leagueId,
          nflSeasonYear: args.nflSeasonYear,
          weekNumber: args.weekNumber,
          status: CommentaryRunStatus.STOPPED,
          stopReason: config.stopReason,
          spendUsd: new Prisma.Decimal(0),
          sentences: [],
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) return { sentences: [] };
      throw error;
    }
    return { sentences: [] };
  }

  const league = await prisma.league.findUnique({
    where: { id: args.leagueId },
    select: { commentaryWeeklyCeilingUsd: true },
  });
  if (!league) {
    throw new Error("league not found");
  }
  const ceilingUsd = league.commentaryWeeklyCeilingUsd;

  let run: { id: string };
  try {
    run = await prisma.commentaryRun.create({
      data: {
        leagueId: args.leagueId,
        nflSeasonYear: args.nflSeasonYear,
        weekNumber: args.weekNumber,
        status: CommentaryRunStatus.STARTED,
        spendUsd: new Prisma.Decimal(0),
        sentences: [],
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { sentences: [] };
    throw error;
  }

  const digest = { year: args.nflSeasonYear, week: args.weekNumber };
  const confirmed: string[] = [];
  const dropped: string[] = [];
  let alreadySaid: string[] | null = null;
  let spend = new Prisma.Decimal(0);

  while (confirmed.length < CONFIRMED_LINE_CAP && spend.lessThan(ceilingUsd)) {
    const promptRows = await loadCommentaryWeekView(args);
    let lines: CommentaryLine[];
    let spentNothing: boolean;
    try {
      if (alreadySaid == null) {
        alreadySaid = await earlierKeptSentences(args.leagueId, run.id);
      }
      const result = await generateText({
        model: config.modelId,
        output: Output.object({ schema: commentaryLineListSchema }),
        prompt: commentaryPrompt({
          rows: promptRows,
          digestYear: digest.year,
          digestWeek: digest.week,
          alreadySaid,
          kept: confirmed,
          dropped,
        }),
      });
      const usage = pricedUsage(result.totalUsage);
      const nextSpend = addCallSpend(spend, usage, config);
      spentNothing = usage == null || nextSpend.equals(spend);
      spend = nextSpend;
      const output = result.output;
      if (output == null) {
        return finishStopped(run.id, "model returned no output", spend, confirmed);
      }
      lines = output.lines;
    } catch (error) {
      return finishStopped(run.id, stopReasonFor(error), spend, confirmed);
    }

    try {
      const freshRows = await loadCommentaryWeekView(args);
      const kept = confirmCommentaryLines(lines, freshRows, digest);
      const keptSentences = new Set(kept);
      for (const sentence of kept) {
        const dropAt = dropped.indexOf(sentence);
        if (dropAt !== -1) dropped.splice(dropAt, 1);
      }
      for (const line of lines) {
        if (keptSentences.has(line.sentence)) continue;
        if (confirmed.includes(line.sentence)) continue;
        if (line.sentence === QUIET_WEEK_SENTENCE || line.sentence.trim() === "") continue;
        if (!dropped.includes(line.sentence)) dropped.push(line.sentence);
      }
      for (const sentence of kept) {
        if (confirmed.length >= CONFIRMED_LINE_CAP) break;
        if (confirmed.includes(sentence)) continue;
        if (alreadySaid?.includes(sentence)) continue;
        confirmed.push(sentence);
      }
      await prisma.commentaryRun.update({
        where: { id: run.id },
        data: { spendUsd: spend, sentences: confirmed },
      });
    } catch (error) {
      return finishStopped(run.id, stopReasonFor(error), spend, confirmed);
    }

    if (spentNothing && confirmed.length < CONFIRMED_LINE_CAP) {
      return finishStopped(run.id, "model call reported no token spend", spend, confirmed);
    }
    if (confirmed.length >= CONFIRMED_LINE_CAP || !spend.lessThan(ceilingUsd)) {
      break;
    }
  }

  const sentences = confirmed.length === 0 ? [QUIET_WEEK_SENTENCE] : confirmed;
  const completed = await prisma.commentaryRun.update({
    where: { id: run.id },
    data: {
      status: CommentaryRunStatus.COMPLETED,
      stopReason: null,
      spendUsd: spend,
      sentences,
    },
  });
  return { sentences: digestCommentarySentences(completed) };
}
