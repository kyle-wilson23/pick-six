import "server-only";

import { CommentaryRunStatus, Prisma } from "@prisma/client";

import { buildSubmissionStatus } from "@/lib/admin/build-submission-status";
import { prisma } from "@/lib/db";
import { resolveCurrentSeasonForLeague } from "@/lib/league/resolve-current-season";

import { runCommentary } from "./run-commentary";

export type WrittenHeldCommentary =
  | { ok: false; code: "NO_ACTIVE_WEEK" }
  | { ok: false; code: "NOT_STORED"; stopReason: string | null }
  | {
      ok: true;
      nflSeasonYear: number;
      weekNumber: number;
      status: CommentaryRunStatus;
      sentences: string[];
      stopReason: string | null;
    };

type StoppedCommentaryRow = {
  sentences: string[];
  stopReason: string | null;
  spendUsd: Prisma.Decimal;
};

/** Store this week's note. Does not send mail or change the digest sent time. */
export async function writeHeldCommentary(args: {
  leagueId: string;
  viewerUserId: string;
}): Promise<WrittenHeldCommentary> {
  const season = await resolveCurrentSeasonForLeague(prisma.season, args.leagueId);
  const payload = await buildSubmissionStatus({
    leagueId: args.leagueId,
    viewerUserId: args.viewerUserId,
  });
  if (season == null || payload.weekNumber == null) {
    return { ok: false, code: "NO_ACTIVE_WEEK" };
  }

  const week = {
    leagueId: args.leagueId,
    nflSeasonYear: season.nflSeasonYear,
    weekNumber: payload.weekNumber,
  };
  const existing = await prisma.commentaryRun.findUnique({
    where: { leagueId_nflSeasonYear_weekNumber: week },
    select: { status: true, sentences: true, stopReason: true, spendUsd: true },
  });
  const stoppedRow = existing?.status === CommentaryRunStatus.STOPPED ? existing : null;

  await prisma.commentaryRun.deleteMany({
    where: { ...week, status: CommentaryRunStatus.STOPPED },
  });

  try {
    await runCommentary(week);
  } catch (error) {
    await restoreStoppedRow(week, stoppedRow);
    throw error;
  }

  const row = await prisma.commentaryRun.findUnique({
    where: { leagueId_nflSeasonYear_weekNumber: week },
    select: { status: true, sentences: true, stopReason: true },
  });

  if (row?.status !== CommentaryRunStatus.COMPLETED) {
    return { ok: false, code: "NOT_STORED", stopReason: row?.stopReason ?? null };
  }

  return {
    ok: true,
    nflSeasonYear: week.nflSeasonYear,
    weekNumber: week.weekNumber,
    status: row.status,
    sentences: row.sentences,
    stopReason: row.stopReason,
  };
}

async function restoreStoppedRow(
  week: { leagueId: string; nflSeasonYear: number; weekNumber: number },
  stoppedRow: StoppedCommentaryRow | null,
): Promise<void> {
  if (stoppedRow == null) {
    return;
  }
  const current = await prisma.commentaryRun.findUnique({
    where: { leagueId_nflSeasonYear_weekNumber: week },
    select: { status: true },
  });
  if (current != null) {
    return;
  }
  await prisma.commentaryRun.create({
    data: {
      leagueId: week.leagueId,
      nflSeasonYear: week.nflSeasonYear,
      weekNumber: week.weekNumber,
      status: CommentaryRunStatus.STOPPED,
      stopReason: stoppedRow.stopReason,
      spendUsd: stoppedRow.spendUsd,
      sentences: stoppedRow.sentences,
    },
  });
}
