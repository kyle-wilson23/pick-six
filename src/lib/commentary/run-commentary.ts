import "server-only";

import { generateText, Output } from "ai";
import { CommentaryRunStatus, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { logEvent } from "@/lib/logging/log-event";

import { confirmCommentaryLineRecords, rewriteTeamPlayPhrase } from "./checker";
import { readCommentaryConfig, type CommentaryConfig } from "./commentary-config";
import { digestCommentarySentences } from "./digest-sentences";
import { ensureLeaguePersons } from "./ensure-league-persons";
import { commentaryLineListSchema, type CommentaryLine } from "./line-schema";
import { QUIET_WEEK_SENTENCE } from "./quiet-week";
import { addCallSpend, type CallTokenUsage } from "./spend";
import { loadCommentaryWeekView, type CommentaryWeekViewRow } from "./week-view";

const CONFIRMED_LINE_CAP = 3;
const NO_PROGRESS_CALL_LIMIT = 3;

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

function formatPassSpend(spend: Prisma.Decimal): string {
  return `$${spend.toString()}`;
}

function quietStopReason(args: {
  callCount: number;
  spend: Prisma.Decimal;
  noProgressStreak: number;
  everyCallEmpty: boolean;
}): string {
  if (args.callCount === 0) {
    return "quiet: ceiling reached after 0 passes, $0";
  }
  if (args.noProgressStreak >= NO_PROGRESS_CALL_LIMIT) {
    if (args.everyCallEmpty) return "quiet: model proposed nothing";
    return `quiet: no line passed the checker after ${args.callCount} passes, ${formatPassSpend(args.spend)}`;
  }
  return `quiet: ceiling reached after ${args.callCount} passes, ${formatPassSpend(args.spend)}`;
}

function gatewayCostFrom(metadata: unknown): unknown {
  if (metadata == null || typeof metadata !== "object") return undefined;
  const gateway = (metadata as { gateway?: unknown }).gateway;
  if (gateway == null || typeof gateway !== "object") return undefined;
  if (!("cost" in gateway)) return undefined;
  return (gateway as { cost: unknown }).cost;
}

function hasConfirmedSentences(sentences: readonly string[]): boolean {
  return sentences.some(
    (sentence) => sentence !== QUIET_WEEK_SENTENCE && sentence.trim() !== "",
  );
}

function logCommentaryCall(args: {
  leagueId: string;
  weekNumber: number;
  callIndex: number;
  inputTokens: number | undefined;
  outputTokens: number | undefined;
  estimatedCostUsd: string;
  linesProposed: number;
  linesKept: number;
  linesDropped: number;
  gatewayCost: unknown;
}): void {
  const context: Record<string, unknown> = {
    callIndex: args.callIndex,
    inputTokens: args.inputTokens ?? null,
    outputTokens: args.outputTokens ?? null,
    estimatedCostUsd: args.estimatedCostUsd,
    linesProposed: args.linesProposed,
    linesKept: args.linesKept,
    linesDropped: args.linesDropped,
  };
  if (args.gatewayCost !== undefined) {
    context.gatewayCost = args.gatewayCost;
  }
  logEvent({
    level: "info",
    domain: "commentary",
    leagueId: args.leagueId,
    weekNumber: args.weekNumber,
    action: "model_call",
    message: "commentary model call",
    context,
  });
}

function voiceSamples(digestYear: number): string[] {
  const spanEnd = digestYear > 2024 ? digestYear : 2024;
  return [
    `Troy Wefers won 16 weeks in a row to open 2024, weeks 1 through 16. Week 1 was a 2-point win on NE. He finished with 18 points, the highest total in 2021–${spanEnd}.`,
    `In 2022 week 10, four players scored 2 points on WAS. That is the only week in 2021–${spanEnd} with four 2-point results.`,
    `Webster Steele picked TB in the same week in 2022, 2023, and ${spanEnd}, and won each time.`,
    `In the same week, Webster Steele scored 2 points on TB in 2022, 2023, and ${spanEnd}.`,
  ];
}

const REJECTED_SINGLE_RESULT = "Webster Steele won in 2024 week 13 on TB for 1 point.";

const REJECTED_ONE_POINT_CROWD =
  "In 2021 week 14, players like Gordo, Alex, Ben, Kevin, Kyle, and Jordan scored 1 point with various teams, marking a notable week in that year.";

const REJECTED_ONE_POINT_PAIR =
  "In 2021 week 14, Gordo and Alex scored 1 point on LAC, marking a notable week in that year.";

const REJECTED_ONE_POINT_WENT =
  "In 2021 week 16, Gordo went 1 point with the team KC, marking a notable week in that year.";

const REJECTED_TWO_POINT_WIN =
  "Colin scored a 2-point win on CLE in week 8 of 2024.";

function namedSentences(heading: string, sentences: readonly string[]): string {
  const lines = sentences
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence !== "");
  if (lines.length === 0) return `${heading}\nnone.`;
  return [heading, ...lines.map((sentence) => `- ${sentence}`)].join("\n");
}

function countClaimRules(digestYear: number, digestWeek: number): string {
  const prior = digestYear - 1;
  return [
    "Each line also has a count field. Set count to null unless the sentence states a count. When it does, attach a claim to the line: personId, outcome, points, team, weekFrom, weekTo, and years, a list of year and count pairs. A null personId, outcome, points, team, weekFrom, or weekTo does not restrict.",
    "Share one filter across every year in a claim, so years compare like for like. A count is the number of rows in that year that match the filter. Every year in the claim must be in these rows and appear once. Name every claimed year in the sentence. Write every claimed count in the sentence as digits or a number word through twenty. Write a count of 0 as \"no\" or \"none.\"",
    `A claim that names ${digestYear} needs weekTo set, no later than ${digestWeek}, and counts ${digestYear} only through weekTo. The line still copies one cell. The app recounts the claim from these rows and drops the line when any count differs.`,
    `Claim sample, voice only: "Through week ${digestWeek}, ${digestYear} has six 2-point wins. ${prior} had three in the same weeks." with count outcome WIN, points 2, personId null, team null, weekFrom 1, weekTo ${digestWeek}, years ${digestYear}:6 and ${prior}:3.`,
  ].join(" ");
}

function commentaryPrompt(args: {
  rows: CommentaryWeekViewRow[];
  digestYear: number;
  digestWeek: number;
  alreadySaid: readonly string[];
  kept: readonly string[];
  dropped: readonly string[];
}): string {
  const rows = args.rows.filter(
    (row) => row.year !== args.digestYear || row.week <= args.digestWeek,
  );
  return [
    "Each line needs the sentence plus personId, year, week, outcome, points, and team. Copy those cells from these rows. Copy teamAbbreviation into team.",
    "Use only these rows.",
    countClaimRules(args.digestYear, args.digestWeek),
    `The current season is ${args.digestYear}. The digest week is ${args.digestWeek}.`,
    `First, write this before any other line when these rows include ${args.digestYear}: a year-to-date line is a span of more than one year that ends in ${args.digestYear} through week ${args.digestWeek} and names an earlier year in these rows. Do not stop that span at an earlier year.`,
    `Second, write this next when an earlier year in these rows has week ${args.digestWeek}: a record or other interesting fact about that week in one or more earlier years. One past season is enough.`,
    "Write those in that order only when the rows support them. After them, a past-season streak, a season high or low that is not that year-to-date line, or a fact about a different week may still be written.",
    `A sentence that is only ${args.digestYear} is not a line.`,
    "Name only years present in these rows.",
    'Write "1 point" or "2 points."',
    "1 point is the ordinary correct pick. A line whose news is a 1-point win in one week is not a fact, whether it is written as 1 point, 1 points, 1-point, 1-points, one point, one points, one-point, or one-points, whether the verb is scored, went, or another word, whether the teams match or vary, and it does not fill the second line. Do not call that week notable. A streak, a season high or low, several people scoring 2 on the same team, the same person and week across years, and a week of misses still count.",
    "The three kept sentences use different shapes. Do not write three sentences that share a shape.",
    "Each line is a different fact. A line that restates a kept line's fact in other words is dropped. That is a line about the same person that names a year and week a kept line names, or a line with the same team and score that names a year and week a kept line names.",
    "A worthwhile line is one of: a year-to-date span of more than one year that ends in the digest year through the digest week; a streak with its weeks; a season point total that is the high or the low in the loaded years; several people scoring 2 on the same team in one week; the same person, team, and week across named years; who has the most 2-point weeks; a year with no 2-point week, beside the other years' counts; a bad season of real picks; a repeated team-and-week with mixed results. A week with no team can be included when its count is stated.",
    "Whether a line is the only or the highest is your reading of the rows.",
    "These samples are voice only. The names in them are not rows. Sample order is not the line order.",
    "Do not copy a sample sentence unless the rows show that event.",
    ...voiceSamples(args.digestYear),
    `Rejected: "${REJECTED_SINGLE_RESULT}"`,
    `Rejected: "${REJECTED_ONE_POINT_CROWD}"`,
    `Rejected: "${REJECTED_ONE_POINT_PAIR}"`,
    `Rejected: "${REJECTED_ONE_POINT_WENT}"`,
    `Rejected: "${REJECTED_TWO_POINT_WIN}"`,
    'Members make picks. They do not play for a team. Do not write "playing for," "played for," or "plays for." Name the team with "with," "using," "by selecting," "picked," or "on."',
    'Do not write "X won in YEAR week N on TEAM for P points."',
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

type CallableCommentaryConfig = Extract<CommentaryConfig, { callable: true }>;

type CommentaryPassOutcome =
  | {
      outcome: "stopped";
      stopReason: string;
      spend: Prisma.Decimal;
      sentences: string[];
      callCount: number;
    }
  | {
      outcome: "completed";
      spend: Prisma.Decimal;
      sentences: string[];
      stopReason: string | null;
      callCount: number;
    };

export type CompletedCommentaryReplacement =
  | { stored: true; sentences: string[]; stopReason: string | null }
  | { stored: false; stopReason: string };

async function stopCommentaryPass(args: {
  persistDuringPass: boolean;
  runId: string;
  stopReason: string;
  passSpend: Prisma.Decimal;
  priorSpendUsd: Prisma.Decimal;
  sentences: string[];
  callCount: number;
}): Promise<CommentaryPassOutcome> {
  if (args.persistDuringPass) {
    await finishStopped(
      args.runId,
      args.stopReason,
      args.priorSpendUsd.add(args.passSpend),
      args.sentences,
    );
  }
  return {
    outcome: "stopped",
    stopReason: args.stopReason,
    spend: args.passSpend,
    sentences: args.sentences,
    callCount: args.callCount,
  };
}

/** Ceiling, checker, and model loop. Pass spend starts at zero. Mid-pass writes run only when asked. */
async function executeCommentaryPass(args: {
  runId: string;
  leagueId: string;
  nflSeasonYear: number;
  weekNumber: number;
  ceilingUsd: Prisma.Decimal;
  config: CallableCommentaryConfig;
  persistDuringPass: boolean;
  priorSpendUsd: Prisma.Decimal;
}): Promise<CommentaryPassOutcome> {
  const digest = { year: args.nflSeasonYear, week: args.weekNumber };
  const confirmed: string[] = [];
  const confirmedLines: CommentaryLine[] = [];
  const dropped: string[] = [];
  let alreadySaid: string[] | null = null;
  let spend = new Prisma.Decimal(0);
  let callCount = 0;
  let noProgressStreak = 0;
  let everyCallEmpty = true;
  const storedSpend = () => args.priorSpendUsd.add(spend);

  while (
    confirmed.length < CONFIRMED_LINE_CAP &&
    spend.lessThan(args.ceilingUsd) &&
    noProgressStreak < NO_PROGRESS_CALL_LIMIT
  ) {
    const promptRows = await loadCommentaryWeekView(args);
    let lines: CommentaryLine[];
    let spentNothing: boolean;
    let inputTokens: number | undefined;
    let outputTokens: number | undefined;
    let estimatedCostUsd = "0";
    let gatewayCost: unknown;
    let calledModel = false;
    try {
      if (alreadySaid == null) {
        alreadySaid = await earlierKeptSentences(args.leagueId, args.runId);
      }
      calledModel = true;
      callCount += 1;
      const result = await generateText({
        model: args.config.modelId,
        output: Output.object({ schema: commentaryLineListSchema }),
        prompt: commentaryPrompt({
          rows: promptRows,
          digestYear: digest.year,
          digestWeek: digest.week,
          alreadySaid,
          kept: confirmed,
          dropped,
        }),
        ...(args.config.reasoningEffort == null
          ? {}
          : {
              providerOptions: {
                openai: { reasoningEffort: args.config.reasoningEffort },
              },
            }),
      });
      const usage = pricedUsage(result.totalUsage);
      const nextSpend = addCallSpend(spend, usage, args.config);
      spentNothing = usage == null || nextSpend.equals(spend);
      estimatedCostUsd = nextSpend.sub(spend).toString();
      spend = nextSpend;
      inputTokens = result.totalUsage?.inputTokens;
      outputTokens = result.totalUsage?.outputTokens;
      gatewayCost = gatewayCostFrom(result.providerMetadata);
      const output = result.output;
      if (output == null) {
        logCommentaryCall({
          leagueId: args.leagueId,
          weekNumber: args.weekNumber,
          callIndex: callCount,
          inputTokens,
          outputTokens,
          estimatedCostUsd,
          linesProposed: 0,
          linesKept: 0,
          linesDropped: 0,
          gatewayCost,
        });
        return stopCommentaryPass({
          persistDuringPass: args.persistDuringPass,
          runId: args.runId,
          stopReason: "model returned no output",
          passSpend: spend,
          priorSpendUsd: args.priorSpendUsd,
          sentences: confirmed,
          callCount,
        });
      }
      lines = output.lines;
    } catch (error) {
      if (calledModel) {
        logCommentaryCall({
          leagueId: args.leagueId,
          weekNumber: args.weekNumber,
          callIndex: callCount,
          inputTokens,
          outputTokens,
          estimatedCostUsd,
          linesProposed: 0,
          linesKept: 0,
          linesDropped: 0,
          gatewayCost,
        });
      }
      return stopCommentaryPass({
        persistDuringPass: args.persistDuringPass,
        runId: args.runId,
        stopReason: stopReasonFor(error),
        passSpend: spend,
        priorSpendUsd: args.priorSpendUsd,
        sentences: confirmed,
        callCount,
      });
    }

    const confirmedBefore = confirmed.length;
    try {
      const freshRows = await loadCommentaryWeekView(args);
      const keptRecords = confirmCommentaryLineRecords(
        lines,
        freshRows,
        digest,
        confirmedLines,
      );
      const kept = keptRecords.map((record) => record.sentence);
      const keptSentences = new Set(kept);
      for (const sentence of kept) {
        const dropAt = dropped.indexOf(sentence);
        if (dropAt !== -1) dropped.splice(dropAt, 1);
      }
      for (const line of lines) {
        const asKept = rewriteTeamPlayPhrase(line.sentence);
        if (keptSentences.has(line.sentence) || keptSentences.has(asKept)) continue;
        if (confirmed.includes(line.sentence) || confirmed.includes(asKept)) continue;
        if (line.sentence === QUIET_WEEK_SENTENCE || line.sentence.trim() === "") continue;
        if (!dropped.includes(line.sentence)) dropped.push(line.sentence);
      }
      for (const { sentence, line } of keptRecords) {
        if (confirmed.length >= CONFIRMED_LINE_CAP) break;
        if (confirmed.includes(sentence)) continue;
        if (alreadySaid?.some((said) => said === sentence || rewriteTeamPlayPhrase(said) === sentence)) {
          continue;
        }
        confirmed.push(sentence);
        confirmedLines.push(line);
      }
      if (args.persistDuringPass) {
        await prisma.commentaryRun.update({
          where: { id: args.runId },
          data: { spendUsd: storedSpend(), sentences: confirmed },
        });
      }
    } catch (error) {
      logCommentaryCall({
        leagueId: args.leagueId,
        weekNumber: args.weekNumber,
        callIndex: callCount,
        inputTokens,
        outputTokens,
        estimatedCostUsd,
        linesProposed: lines.length,
        linesKept: 0,
        linesDropped: lines.length,
        gatewayCost,
      });
      return stopCommentaryPass({
        persistDuringPass: args.persistDuringPass,
        runId: args.runId,
        stopReason: stopReasonFor(error),
        passSpend: spend,
        priorSpendUsd: args.priorSpendUsd,
        sentences: confirmed,
        callCount,
      });
    }

    const linesKept = confirmed.length - confirmedBefore;
    logCommentaryCall({
      leagueId: args.leagueId,
      weekNumber: args.weekNumber,
      callIndex: callCount,
      inputTokens,
      outputTokens,
      estimatedCostUsd,
      linesProposed: lines.length,
      linesKept,
      linesDropped: Math.max(0, lines.length - linesKept),
      gatewayCost,
    });

    if (lines.length > 0) everyCallEmpty = false;
    if (linesKept > 0) noProgressStreak = 0;
    else noProgressStreak += 1;

    if (spentNothing && confirmed.length < CONFIRMED_LINE_CAP) {
      return stopCommentaryPass({
        persistDuringPass: args.persistDuringPass,
        runId: args.runId,
        stopReason: "model call reported no token spend",
        passSpend: spend,
        priorSpendUsd: args.priorSpendUsd,
        sentences: confirmed,
        callCount,
      });
    }
    if (
      confirmed.length >= CONFIRMED_LINE_CAP ||
      !spend.lessThan(args.ceilingUsd) ||
      noProgressStreak >= NO_PROGRESS_CALL_LIMIT
    ) {
      break;
    }
  }

  if (confirmed.length === 0) {
    return {
      outcome: "completed",
      spend,
      sentences: [QUIET_WEEK_SENTENCE],
      stopReason: quietStopReason({
        callCount,
        spend,
        noProgressStreak,
        everyCallEmpty,
      }),
      callCount,
    };
  }
  return {
    outcome: "completed",
    spend,
    sentences: confirmed,
    stopReason: null,
    callCount,
  };
}

export type CommentaryComparisonPass = {
  outcome: "completed" | "stopped";
  sentences: string[];
  stopReason: string | null;
  spendUsd: string;
  callCount: number;
};

/**
 * Run one commentary pass against the live book without writing CommentaryRun.
 * Used by the model comparison. Requires the league hold (`commentaryDebug`) to be on.
 */
export async function runCommentaryComparisonPass(
  args: RunKey,
): Promise<CommentaryComparisonPass> {
  const config = readCommentaryConfig();
  if (!config.callable) {
    return {
      outcome: "stopped",
      sentences: [],
      stopReason: config.stopReason,
      spendUsd: "0",
      callCount: 0,
    };
  }

  const league = await prisma.league.findUnique({
    where: { id: args.leagueId },
    select: { commentaryWeeklyCeilingUsd: true, commentaryDebug: true },
  });
  if (!league) {
    throw new Error("league not found");
  }
  if (!league.commentaryDebug) {
    throw new Error("commentary comparison needs the league hold on");
  }

  const pass = await executeCommentaryPass({
    runId: `comparison-${args.leagueId}-${args.nflSeasonYear}-${args.weekNumber}`,
    leagueId: args.leagueId,
    nflSeasonYear: args.nflSeasonYear,
    weekNumber: args.weekNumber,
    ceilingUsd: league.commentaryWeeklyCeilingUsd,
    config,
    persistDuringPass: false,
    priorSpendUsd: new Prisma.Decimal(0),
  });
  return {
    outcome: pass.outcome,
    sentences: pass.sentences,
    stopReason: pass.stopReason,
    spendUsd: pass.spend.toString(),
    callCount: pass.callCount,
  };
}

export async function runCommentary(
  args: RunKey & { carriedSpendUsd?: Prisma.Decimal },
): Promise<CommentaryRunResult> {
  await ensureLeaguePersons(args.leagueId);
  const carriedSpendUsd = args.carriedSpendUsd ?? new Prisma.Decimal(0);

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
          spendUsd: carriedSpendUsd,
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
        spendUsd: carriedSpendUsd,
        sentences: [],
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { sentences: [] };
    throw error;
  }

  const pass = await executeCommentaryPass({
    runId: run.id,
    leagueId: args.leagueId,
    nflSeasonYear: args.nflSeasonYear,
    weekNumber: args.weekNumber,
    ceilingUsd,
    config,
    persistDuringPass: true,
    priorSpendUsd: carriedSpendUsd,
  });
  if (pass.outcome === "stopped") {
    return { sentences: [] };
  }
  const completed = await prisma.commentaryRun.update({
    where: { id: run.id },
    data: {
      status: CommentaryRunStatus.COMPLETED,
      stopReason: pass.stopReason,
      spendUsd: carriedSpendUsd.add(pass.spend),
      sentences: pass.sentences,
    },
  });
  return { sentences: digestCommentarySentences(completed) };
}

/** Write a new pass onto a completed row only when that pass itself finishes. */
export async function replaceCompletedCommentary(
  args: RunKey & { runId: string },
): Promise<CompletedCommentaryReplacement> {
  await ensureLeaguePersons(args.leagueId);

  const config = readCommentaryConfig();
  if (!config.callable) {
    return { stored: false, stopReason: config.stopReason };
  }

  const league = await prisma.league.findUnique({
    where: { id: args.leagueId },
    select: { commentaryWeeklyCeilingUsd: true },
  });
  if (!league) {
    throw new Error("league not found");
  }

  const existing = await prisma.commentaryRun.findUnique({
    where: { id: args.runId },
    select: { spendUsd: true, sentences: true, stopReason: true, status: true },
  });
  if (existing == null) {
    throw new Error("commentary run not found");
  }

  const pass = await executeCommentaryPass({
    runId: args.runId,
    leagueId: args.leagueId,
    nflSeasonYear: args.nflSeasonYear,
    weekNumber: args.weekNumber,
    ceilingUsd: league.commentaryWeeklyCeilingUsd,
    config,
    persistDuringPass: false,
    priorSpendUsd: existing.spendUsd,
  });
  const storedSpend = existing.spendUsd.add(pass.spend);
  if (pass.outcome === "stopped") {
    await prisma.commentaryRun.update({
      where: { id: args.runId },
      data: { spendUsd: storedSpend },
    });
    return { stored: false, stopReason: pass.stopReason };
  }

  const keepExisting =
    pass.sentences.length === 1 &&
    pass.sentences[0] === QUIET_WEEK_SENTENCE &&
    hasConfirmedSentences(existing.sentences);
  const completed = await prisma.commentaryRun.update({
    where: { id: args.runId },
    data: keepExisting
      ? {
          spendUsd: storedSpend,
        }
      : {
          status: CommentaryRunStatus.COMPLETED,
          stopReason: pass.stopReason,
          spendUsd: storedSpend,
          sentences: pass.sentences,
        },
  });
  return {
    stored: true,
    sentences: digestCommentarySentences(completed),
    stopReason: completed.stopReason,
  };
}
