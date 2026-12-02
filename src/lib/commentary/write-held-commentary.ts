import "server-only";

import { CommentaryRunStatus } from "@prisma/client";

import { buildSubmissionStatus } from "@/lib/admin/build-submission-status";
import { prisma } from "@/lib/db";
import { resolveCurrentSeasonForLeague } from "@/lib/league/resolve-current-season";

import { runCommentary } from "./run-commentary";

export type WrittenHeldCommentary =
  | { ok: false; code: "NO_ACTIVE_WEEK" }
  | {
      ok: true;
      nflSeasonYear: number;
      weekNumber: number;
      status: CommentaryRunStatus;
      sentences: string[];
      stopReason: string | null;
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

  await prisma.commentaryRun.deleteMany({
    where: {
      leagueId: args.leagueId,
      nflSeasonYear: season.nflSeasonYear,
      weekNumber: payload.weekNumber,
      status: CommentaryRunStatus.STOPPED,
    },
  });

  await runCommentary({
    leagueId: args.leagueId,
    nflSeasonYear: season.nflSeasonYear,
    weekNumber: payload.weekNumber,
  });

  const row = await prisma.commentaryRun.findUnique({
    where: {
      leagueId_nflSeasonYear_weekNumber: {
        leagueId: args.leagueId,
        nflSeasonYear: season.nflSeasonYear,
        weekNumber: payload.weekNumber,
      },
    },
    select: { status: true, sentences: true, stopReason: true },
  });

  return {
    ok: true,
    nflSeasonYear: season.nflSeasonYear,
    weekNumber: payload.weekNumber,
    status: row?.status ?? CommentaryRunStatus.STOPPED,
    sentences: row?.sentences ?? [],
    stopReason: row?.stopReason ?? null,
  };
}
