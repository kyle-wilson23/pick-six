import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";

import { AdminAuditLog } from "@/components/admin/AdminAuditLog";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { AdminEmailComposer } from "@/components/admin/AdminEmailComposer";
import { AdminExportCsvButton } from "@/components/admin/AdminExportCsvButton";
import { AdminJailedVerification } from "@/components/admin/AdminJailedVerification";
import { AdminOnDemandEmailCard } from "@/components/admin/AdminOnDemandEmailCard";
import { AdminReminderControls } from "@/components/admin/AdminReminderControls";
import { AdminSimulationControls } from "@/components/admin/AdminSimulationControls";
import { AdminSubmissionCard } from "@/components/admin/AdminSubmissionCard";
import { AdminWeeklyEmailStatus } from "@/components/admin/AdminWeeklyEmailStatus";
import { CommentaryCeilingField } from "@/components/admin/CommentaryCeilingField";
import { CommentaryDebugSwitch } from "@/components/admin/CommentaryDebugSwitch";
import { CommentarySwitch } from "@/components/admin/CommentarySwitch";
import { HeldCommentaryNote } from "@/components/admin/HeldCommentaryNote";
import { WriteHeldCommentaryButton } from "@/components/admin/WriteHeldCommentaryButton";
import { auth } from "@/lib/auth";
import { heldCommentaryNote } from "@/lib/commentary/digest-sentences";
import { buildAdminOverrideData } from "@/lib/admin/build-admin-override-data";
import { getAuditLog } from "@/lib/admin/get-audit-log";
import { getJailedVerification } from "@/lib/admin/get-jailed-verification";
import {
  getWeeklyEmailStatus,
  isTuesdayDigestComposerAvailable,
} from "@/lib/admin/get-weekly-email-status";
import {
  buildSubmissionStatus,
  type AdminSubmissionStatusPayload,
} from "@/lib/admin/build-submission-status";
import { prisma } from "@/lib/db";
import { getLeagueAccess, hasCurrentSeasonLeagueAccess } from "@/lib/league/get-league-access";
import { listLeagueRoster } from "@/lib/league/list-league-roster";
import { resolveCurrentSeasonForLeague } from "@/lib/league/resolve-current-season";
import { logEvent } from "@/lib/logging/log-event";
import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

type PageProps = {
  params: Promise<{ leagueId: string }>;
};

export default async function LeagueAdminDashboardPage({ params }: PageProps) {
  const { leagueId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    notFound();
  }

  const access = await getLeagueAccess(session.user.id, leagueId);
  if (!access?.isAdmin || !hasCurrentSeasonLeagueAccess(access)) {
    notFound();
  }

  const { league } = access;

  let payload: AdminSubmissionStatusPayload;
  let overrideData: Awaited<ReturnType<typeof buildAdminOverrideData>>;
  let auditEntries: Awaited<ReturnType<typeof getAuditLog>>;
  let season: Awaited<ReturnType<typeof resolveCurrentSeasonForLeague>>;
  let roster: Awaited<ReturnType<typeof listLeagueRoster>>;
  try {
    [payload, overrideData, auditEntries, season, roster] = await Promise.all([
      buildSubmissionStatus({ leagueId, viewerUserId: session.user.id }),
      buildAdminOverrideData({ leagueId }),
      getAuditLog({ leagueId }),
      resolveCurrentSeasonForLeague(prisma.season, leagueId),
      listLeagueRoster(leagueId),
    ]);
  } catch {
    notFound();
  }

  const jailedVerification = await getJailedVerification({ leagueId }).catch(() => null);

  const { weekNumber, participants } = payload;
  const showOverrideUi = overrideData != null && weekNumber != null;
  const outstandingCount = participants.filter((p) => p.submittedPick === null).length;
  const allSubmitted =
    weekNumber != null && participants.length > 0 && outstandingCount === 0;
  const noteRecipients = roster
    .filter((entry) => entry.userId !== session.user.id)
    .map((entry) => ({
      membershipId: entry.membershipId,
      displayName: entry.displayName,
    }));

  let weeklyEmailStatus: Awaited<ReturnType<typeof getWeeklyEmailStatus>> | undefined;
  let weeklyEmailStatusError = false;
  try {
    weeklyEmailStatus = await getWeeklyEmailStatus({
      leagueId,
      outstandingCount,
    });
  } catch (e) {
    weeklyEmailStatusError = true;
    logEvent({
      level: "error",
      domain: "api",
      route: `/leagues/${leagueId}/admin`,
      action: "weekly_email_status_failed",
      leagueId,
      message: "failed to load weekly email status for admin card",
      context: { error: e instanceof Error ? e.message : String(e) },
    });
  }

  const commentaryRun =
    league.commentaryDebug && season != null && weekNumber != null
      ? await prisma.commentaryRun.findUnique({
          where: {
            leagueId_nflSeasonYear_weekNumber: {
              leagueId,
              nflSeasonYear: season.nflSeasonYear,
              weekNumber,
            },
          },
          select: { status: true, sentences: true, stopReason: true },
        })
      : null;
  const heldNote = heldCommentaryNote({
    commentaryDebug: league.commentaryDebug,
    run: commentaryRun,
  });

  return (
    <Stack
      component="main"
      id="main-content"
      tabIndex={-1}
      spacing={3}
      sx={{
        ...skipTargetMainSx,
        ...appContentWidthSx,
        px: 2,
        py: 4,
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        alignItems={{ xs: "stretch", md: "flex-start" }}
        justifyContent="space-between"
      >
        <Typography variant="h4" component="h1">
          {weekNumber != null ? `Week ${weekNumber} — Submission Status` : "No active week"}
        </Typography>
        <AdminExportCsvButton leagueId={leagueId} />
      </Stack>

      {allSubmitted ? (
        <Typography variant="body1" color="success.main">
          All participants have submitted picks this week
        </Typography>
      ) : null}

      {league.isTestLeague && season ? (
        <AdminSimulationControls
          leagueId={leagueId}
          firstCompetitionWeek={season.firstCompetitionWeek}
          simulationWeekCount={season.simulationWeekCount}
          simulatedCurrentWeek={season.simulatedCurrentWeek}
        />
      ) : null}

      <Stack direction={{ xs: "column", md: "row" }} spacing={3} alignItems="stretch">
        <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
          {weekNumber == null ? (
            <Typography variant="body2" color="text.secondary">
              Pick submission status will appear here once the season is initialized and game
              schedule data is available.
            </Typography>
          ) : participants.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              No participants found for this league.
            </Typography>
          ) : showOverrideUi && overrideData != null ? (
            <AdminDashboardClient
              leagueId={leagueId}
              weekNumber={overrideData.weekNumber}
              participants={participants}
              overrideData={overrideData}
            />
          ) : (
            <Stack spacing={1.5} aria-label="Participant submission status">
              {participants.map((participant) => (
                <AdminSubmissionCard
                  key={participant.membershipId}
                  displayName={participant.displayName}
                  submittedPick={participant.submittedPick}
                />
              ))}
            </Stack>
          )}
        </Stack>

        <Stack spacing={3} sx={{ flex: 1, minWidth: 0 }}>
          <Stack spacing={1}>
            <Typography variant="h5" component="h2">
              Weekly Email
            </Typography>
            <CommentarySwitch
              leagueId={leagueId}
              commentaryEnabled={league.commentaryEnabled}
            />
            {access.isSuperuser ? (
              <Stack spacing={1.5}>
                <CommentaryDebugSwitch
                  key={`${leagueId}-commentary-debug`}
                  leagueId={leagueId}
                  commentaryDebug={league.commentaryDebug}
                />
                <CommentaryCeilingField
                  key={`${leagueId}-commentary-ceiling`}
                  leagueId={leagueId}
                  ceilingUsd={league.commentaryWeeklyCeilingUsd.toString()}
                />
                {weekNumber != null && (
                  <WriteHeldCommentaryButton
                    leagueId={leagueId}
                    commentaryDebug={league.commentaryDebug}
                  />
                )}
              </Stack>
            ) : null}
            <HeldCommentaryNote
              sentences={heldNote.sentences}
              stopReason={heldNote.stopReason}
            />
            <AdminEmailComposer
              leagueId={leagueId}
              weekNumber={weekNumber}
              digestAvailable={
                league.isTestLeague ||
                isTuesdayDigestComposerAvailable(weeklyEmailStatus?.tuesdayDigest)
              }
            />
          </Stack>

          <Stack spacing={1}>
            <Typography variant="h5" component="h2">
              Reminder Emails
            </Typography>
            <AdminReminderControls
              leagueId={leagueId}
              weekNumber={weekNumber}
              outstandingCount={outstandingCount}
            />
          </Stack>

          <AdminWeeklyEmailStatus
            status={weeklyEmailStatus}
            loadError={weeklyEmailStatusError}
          />

          <AdminOnDemandEmailCard leagueId={leagueId} recipients={noteRecipients} />
        </Stack>
      </Stack>

      <AdminJailedVerification
        verification={jailedVerification}
        weekNumber={weekNumber}
      />

      <AdminAuditLog entries={auditEntries} />
    </Stack>
  );
}
