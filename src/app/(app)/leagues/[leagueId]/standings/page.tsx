import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";

import { SeasonYearSelect } from "@/components/league/SeasonYearSelect";
import { TestLeagueBanner } from "@/components/league/TestLeagueBanner";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLeagueAccess, isPastOnlyLeagueReview } from "@/lib/league/get-league-access";
import {
  getLeagueCurrentSeasonYear,
  leagueHasSeasonYear,
  listLeagueSeasonYears,
  parseSeasonYearSearchParam,
  resolveLeagueSeasonYear,
} from "@/lib/league/resolve-league-season-year";
import { getBookYearStandings } from "@/lib/scoring/get-book-year-standings";
import { getLeagueStandings } from "@/lib/scoring/get-league-standings";
import { rankBiggestLosers } from "@/lib/scoring/rank-biggest-losers";
import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

type PageProps = {
  params: Promise<{ leagueId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LeagueStandingsPage({ params, searchParams }: PageProps) {
  const { leagueId } = await params;
  const session = await auth();
  if (!session?.user?.id) {
    notFound();
  }

  const access = await getLeagueAccess(session.user.id, leagueId);
  if (!access) {
    notFound();
  }

  const currentSeasonYear = await getLeagueCurrentSeasonYear(leagueId);
  if (currentSeasonYear == null) {
    notFound();
  }

  const pastOnly = isPastOnlyLeagueReview(access);
  const years = await listLeagueSeasonYears({
    leagueId,
    membershipId: access.membership?.id ?? null,
    currentSeasonYear,
    omitCurrentYear: pastOnly,
  });
  if (pastOnly && years.length === 0) {
    notFound();
  }
  const sp = await searchParams;
  const seasonYear = resolveLeagueSeasonYear({
    requestedYear: parseSeasonYearSearchParam(sp?.seasonYear),
    years,
    currentSeasonYear,
    fallbackToMostRecentListed: pastOnly,
  });

  const hasSeason = await leagueHasSeasonYear(leagueId, seasonYear);
  const standings = hasSeason
    ? await getLeagueStandings(prisma, { leagueId, nflSeasonYear: seasonYear })
    : await getBookYearStandings(prisma, { leagueId, nflSeasonYear: seasonYear });
  const currentMembershipId = access.membership?.id ?? "";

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
        alignItems={{ xs: "stretch", md: "center" }}
        justifyContent="space-between"
      >
        <Typography variant="h4" component="h1">
          Standings
        </Typography>
        <Stack alignItems="flex-end">
          <SeasonYearSelect leagueId={leagueId} years={years} value={seasonYear} />
        </Stack>
      </Stack>

      {access.league.isTestLeague ? <TestLeagueBanner /> : null}

      <StandingsTable standings={standings} currentMembershipId={currentMembershipId} />

      {standings.length > 0 ? (
        <Stack spacing={1}>
          <Typography variant="h6" component="h2">
            Biggest Loser
          </Typography>
          <StandingsTable
            variant="biggest-loser"
            standings={rankBiggestLosers(standings)}
            currentMembershipId={currentMembershipId}
          />
        </Stack>
      ) : null}
    </Stack>
  );
}
