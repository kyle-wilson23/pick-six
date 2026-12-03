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

type CommentaryRowSnapshot = {
  status: CommentaryRunStatus;
  sentences: string[];
  stopReason: string | null;
  spendUsd: Prisma.Decimal;
};

const REPLACED_RUN_STATUSES = [CommentaryRunStatus.COMPLETED, CommentaryRunStatus.STOPPED] as const;

/**
 * Store this week's note. A completed or stopped row for this week is removed first.
 * Does not send mail or change the digest sent time.
 */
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
  const snapshot = replacedSnapshot(existing);

  await prisma.commentaryRun.deleteMany({
    where: { ...week, status: { in: [...REPLACED_RUN_STATUSES] } },
  });

  try {
    await runCommentary(week);
  } catch (error) {
    await restoreSnapshot(week, snapshot);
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

function replacedSnapshot(
  existing: CommentaryRowSnapshot | null,
): CommentaryRowSnapshot | null {
  if (
    existing?.status === CommentaryRunStatus.COMPLETED ||
    existing?.status === CommentaryRunStatus.STOPPED
  ) {
    return existing;
  }
  return null;
}

async function restoreSnapshot(
  week: { leagueId: string; nflSeasonYear: number; weekNumber: number },
  snapshot: CommentaryRowSnapshot | null,
): Promise<void> {
  if (snapshot == null) {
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
      status: snapshot.status,
      stopReason: snapshot.stopReason,
      spendUsd: snapshot.spendUsd,
      sentences: snapshot.sentences,
    },
  });
}
