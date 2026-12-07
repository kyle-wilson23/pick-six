import { randomBytes } from "node:crypto";

import { LeagueMembershipRole } from "@prisma/client";

import { isSuperuserEmail } from "@/lib/auth/is-superuser";
import { prisma } from "@/lib/db";
import {
  EMAIL_SEND_CONCURRENCY,
  EMAIL_SEND_MIN_INTERVAL_MS,
  mapWithConcurrency,
} from "@/lib/email/map-with-concurrency";
import { sendInvitationEmail } from "@/lib/email/send-invitation-email";
import { hashInviteToken, INVITATION_TTL_MS } from "@/lib/invitations";
import { isLeagueSeasonOver } from "@/lib/league/is-league-season-over";
import { upsertCurrentYearParticipation } from "@/lib/league/upsert-current-year-participation";
import { normalizeEmail } from "@/lib/normalize-email";
import { resolveGamesForLeague } from "@/lib/nfl/resolve-games-for-league";

export type RenewLeagueResult =
  | { ok: true; created: number; sent: number; failed: number }
  | { ok: false; code: "SEASON_NOT_OVER" };

type CreatedInvite = {
  rawToken: string;
  to: string;
  leagueName: string;
  isTestLeague: boolean;
};

function isLeagueYearUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return false;
  }
  if ((error as { code?: string }).code !== "P2002") {
    return false;
  }
  const target = (error as { meta?: { target?: unknown } }).meta?.target;
  const parts = Array.isArray(target)
    ? target.map((part) => String(part))
    : typeof target === "string"
      ? [target]
      : [];
  const blob = parts.join(" ").toLowerCase();
  const hasLeague = blob.includes("leagueid") || blob.includes("league_id");
  const hasYear = blob.includes("nflseasonyear") || blob.includes("nfl_season_year");
  return hasLeague && hasYear;
}

/**
 * Opens the next season after the league's greatest year, once that year is over.
 * Ended-year admins stay in. Ended-year members get one invitation. Mail goes out after commit.
 */
export async function renewLeague(leagueId: string): Promise<RenewLeagueResult> {
  const league = await prisma.league.findUnique({
    where: { id: leagueId },
    select: { name: true, isTestLeague: true },
  });
  if (!league) {
    throw new Error("League not found");
  }

  const season = await prisma.season.findFirst({
    where: { leagueId },
    orderBy: { nflSeasonYear: "desc" },
    select: {
      nflSeasonYear: true,
      firstCompetitionWeek: true,
      simulationWeekCount: true,
    },
  });

  const games =
    season == null
      ? []
      : await resolveGamesForLeague(prisma, {
          leagueId,
          nflSeasonYear: season.nflSeasonYear,
          isTestLeague: league.isTestLeague,
        });

  if (
    season == null ||
    !isLeagueSeasonOver({
      season,
      isTestLeague: league.isTestLeague,
      games,
    })
  ) {
    return { ok: false, code: "SEASON_NOT_OVER" };
  }

  const nextYear = season.nflSeasonYear + 1;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);

  let toSend: CreatedInvite[];
  try {
    toSend = await prisma.$transaction(async (tx) => {
      await tx.season.create({
        data: {
          leagueId,
          nflSeasonYear: nextYear,
          firstCompetitionWeek: 1,
          simulationWeekCount: league.isTestLeague ? season.simulationWeekCount : null,
          preSeasonInitializedAt: null,
          firstCompetitionWeekLockedAt: null,
          simulatedCurrentWeek: null,
        },
      });

      const participants = await tx.seasonParticipation.findMany({
        where: {
          nflSeasonYear: season.nflSeasonYear,
          membership: { leagueId },
        },
        select: {
          membership: {
            select: {
              id: true,
              role: true,
              user: { select: { email: true } },
            },
          },
        },
      });

      const created: CreatedInvite[] = [];
      for (const row of participants) {
        const email = row.membership.user.email;
        if (isSuperuserEmail(email)) {
          continue;
        }
        if (row.membership.role === LeagueMembershipRole.ADMIN) {
          await upsertCurrentYearParticipation(tx, {
            leagueMembershipId: row.membership.id,
            leagueId,
          });
          continue;
        }
        if (row.membership.role !== LeagueMembershipRole.MEMBER) {
          continue;
        }

        const invitedEmail = normalizeEmail(email);
        await tx.$executeRaw`
          SELECT pg_advisory_xact_lock(
            hashtext(${leagueId}),
            hashtext(${invitedEmail})
          )
        `;
        await tx.invitation.updateMany({
          where: {
            leagueId,
            invitedEmail,
            consumedAt: null,
          },
          data: { consumedAt: now, expiresAt: now },
        });
        const rawToken = randomBytes(32).toString("base64url");
        await tx.invitation.create({
          data: {
            leagueId,
            tokenHash: hashInviteToken(rawToken),
            invitedEmail,
            expiresAt,
          },
        });
        created.push({
          rawToken,
          to: invitedEmail,
          leagueName: league.name,
          isTestLeague: league.isTestLeague,
        });
      }
      return created;
    });
  } catch (error) {
    if (isLeagueYearUniqueViolation(error)) {
      return { ok: false, code: "SEASON_NOT_OVER" };
    }
    throw error;
  }

  const sendResults = await mapWithConcurrency(
    toSend,
    EMAIL_SEND_CONCURRENCY,
    (row) =>
      sendInvitationEmail({
        to: row.to,
        rawToken: row.rawToken,
        leagueName: row.leagueName,
        isTestLeague: row.isTestLeague,
      }),
    { minIntervalMs: EMAIL_SEND_MIN_INTERVAL_MS },
  );
  const sent = sendResults.filter(Boolean).length;
  return {
    ok: true,
    created: toSend.length,
    sent,
    failed: toSend.length - sent,
  };
}
