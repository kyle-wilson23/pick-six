import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";

import { SeasonYearSelect } from "@/components/league/SeasonYearSelect";
import { LeagueResultsTable } from "@/components/results/LeagueResultsTable";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { LeagueMembershipRole } from "@prisma/client";
import { getLeagueAccess } from "@/lib/league/get-league-access";
import {
  getLeagueCurrentSeasonYear,
  listLeagueSeasonYears,
  parseSeasonYearSearchParam,
  resolveLeagueSeasonYear,
} from "@/lib/league/resolve-league-season-year";
import { getLeaguePeerPickHistory } from "@/lib/scoring/get-league-peer-pick-history";
import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

type PageProps = {
  params: Promise<{ leagueId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LeagueResultsPage({ params, searchParams }: PageProps) {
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

  const years = await listLeagueSeasonYears({
    leagueId,
    membershipId:
      access.isParticipant && access.membership != null ? access.membership.id : null,
    currentSeasonYear,
  });
  const sp = await searchParams;
  const seasonYear = resolveLeagueSeasonYear({
    requestedYear: parseSeasonYearSearchParam(sp?.seasonYear),
    years,
    currentSeasonYear,
  });

  const history = await getLeaguePeerPickHistory(prisma, {
    leagueId,
    nflSeasonYear: seasonYear,
    callerRole: access.isAdmin ? LeagueMembershipRole.ADMIN : LeagueMembershipRole.MEMBER,
    callerMembershipId: access.membership?.id,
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
        alignItems={{ xs: "stretch", md: "center" }}
        justifyContent="space-between"
      >
        <Typography variant="h4" component="h1">
          League Results
        </Typography>
        <Stack alignItems="flex-end">
          <SeasonYearSelect
            leagueId={leagueId}
            years={years}
            value={seasonYear}
            surface="results"
          />
        </Stack>
      </Stack>

      <LeagueResultsTable history={history} currentMembershipId={access.membership?.id ?? ""} />
    </Stack>
  );
}
