import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";

import { PickHistoryTable } from "@/components/history/PickHistoryTable";
import { SeasonYearSelect } from "@/components/league/SeasonYearSelect";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getLeagueAccess } from "@/lib/league/get-league-access";
import {
  getLeagueCurrentSeasonYear,
  leagueHasSeasonYear,
  listLeagueSeasonYears,
  parseSeasonYearSearchParam,
  resolveLeagueSeasonYear,
} from "@/lib/league/resolve-league-season-year";
import { getPersonalBookPickHistory } from "@/lib/scoring/get-personal-book-pick-history";
import { getPersonalPickHistory } from "@/lib/scoring/get-personal-pick-history";
import { appContentWidthSx } from "@/theme/app-content-width";
import { skipTargetMainSx } from "@/theme/focus-visible-ring";

type PageProps = {
  params: Promise<{ leagueId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const EMPTY_HISTORY = {
  entries: [],
  totalPoints: 0,
  wins: 0,
  losses: 0,
  ties: 0,
};

export default async function LeagueHistoryPage({ params, searchParams }: PageProps) {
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

  let history = EMPTY_HISTORY;
  if (access.isParticipant && access.membership) {
    const hasSeason = await leagueHasSeasonYear(leagueId, seasonYear);
    history = hasSeason
      ? await getPersonalPickHistory(prisma, {
          leagueId,
          nflSeasonYear: seasonYear,
          membershipId: access.membership.id,
        })
      : await getPersonalBookPickHistory(prisma, {
          leagueId,
          nflSeasonYear: seasonYear,
          membershipId: access.membership.id,
        });
  }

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
          My Picks
        </Typography>
        <Stack alignItems="flex-end">
          <SeasonYearSelect
            leagueId={leagueId}
            years={years}
            value={seasonYear}
            surface="history"
          />
        </Stack>
      </Stack>

      <PickHistoryTable history={history} />
    </Stack>
  );
}
