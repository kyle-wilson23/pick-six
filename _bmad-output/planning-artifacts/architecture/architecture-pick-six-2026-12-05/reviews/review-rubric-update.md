# Rubric update — AD-4 and AD-9 adopted

Verdict: **pass**

Spine left unchanged. This pass judges only the two rules that moved from assumption to adopted: a non-accepter stays in the membership table, drops off the roster, and loses access when the new season starts (AD-4), and the new season starts `firstCompetitionWeek` at 1 (AD-9). Altitude is feature. The app is brownfield. Stack pins were not re-opened.

## Checklist

| Check | Result |
| --- | --- |
| AD-4's Rule is enforceable and prevents its stated divergence | Pass. One predicate: a non-superuser opens the league only with a participation row for the current season, and that same set is the current roster. Renew does not delete the membership. Accept writes the new year on that row. |
| AD-9's Rule is enforceable and prevents its stated divergence | Pass. The new `Season` row sets four existing columns. `firstCompetitionWeek` 1 is the schema default and is not the open flag. |
| Deferred contradicts either rule | Pass. None of the five deferred bullets restore access, delete the membership, copy a locked week, or open picks from renew. |
| Another AD contradicts either rule | Pass. AD-1 through AD-3 and AD-5 through AD-8 name the same membership, the same roster set, and the same unopened season. |
| Brownfield ratification | Pass. Both rules name behavior the code already has a single place to enforce. Neither invents a second gate or a column the schema lacks. |
| Feature altitude | Pass. Both rules are invariants for the stories under this feature. They do not drop into screen copy or a second stack. |

## AD-4 — access follows the current season

The rule is one check plus one list. A non-superuser needs a participation row whose year is the current season (AD-2: the greatest `nflSeasonYear`). The current roster is that same set. At the renew commit the new season becomes current, so a membership with no new-year row is off the roster and cannot open the league. The membership row stays, which is the same sentence as AD-1. Accept, already required by AD-7 to write current-year participation inside the existing transaction, is how that membership comes back.

That split is enforceable in the code that already owns it:

- `resolveLeagueAccess` / `getLeagueAccess` is the open check. Today a membership or the superuser is enough. AD-4 changes the non-superuser arm to current-season participation. Superuser access stays the bypass already in that function, and `isParticipant` stays false for a superuser, which matches "still not a participant and still cannot pick."
- `listLeagueRoster` is the current roster. Today it lists every player membership. AD-4 replaces that filter with the current season's participation rows. AD-8 uses the same participation set when standings is on the current year, so the roster and the current standings cannot pick two populations.

Admins do not fall through the non-accepter hole. AD-3 and AD-6 write the new year for role `ADMIN` that already participates in the ended year, and they invite role `MEMBER` only. An admin keeps a row at commit and keeps access. An invited member does not, until accept. A superuser still gets no row.

No other AD gives the membership row its own open right. AD-8 builds the year list for someone who is already on standings, history, or results. It does not say a past participation row opens the league. CAP-3's earlier-year review remains for a user who has a current-season row, and for the superuser, who can open with none.

## AD-9 — new season starts unopened

The new row is specified with columns that already exist on `Season`:

- `firstCompetitionWeek` starts at 1. The column is `Int @default(1)`, not null. The picks route, week math, and `describeSeasonForParticipant` all treat it as the start week, not as "picks are open."
- A test league copies `simulationWeekCount`. With the start week reset to 1, `finalSimulationWeek(1, count)` equals `count`, which is the final week AD-5 already uses. A production league leaves the column null, as the schema already does.
- `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` start null. The existing pre-season init command is what sets the first and, for a test league, sets `simulatedCurrentWeek` to `firstCompetitionWeek`. Renewal does not call it. Deferred says the same thing.

Picks stay closed because the existing submit path rejects a season whose `preSeasonInitializedAt` is null (`SEASON_NOT_READY`). Cron selection in `getActiveLeagueIds` requires that timestamp too. A start week of 1 does not set either flag, so the new year does not inherit a lock, a finished sim clock, or an open season.

The existing init and picks routes still load a season through `resolveCurrentSeasonForLeague`, which uses `getCurrentNflSeasonYear`. That lookup is already forbidden for anything except NFL sync and crons by AD-2. AD-9 does not hand it back. "The existing pre-season init command" means that command, aimed at the AD-2 current season, not a second opener and not the process clock. Deferred leaves the clock's January label alone; it does not let init keep targeting the ended year.

## Deferred

- The process clock stays UTC year or `NFL_SEASON_YEAR`. That does not restore a non-accepter and does not set `firstCompetitionWeek` from the ended season.
- A Resend failure after commit leaves the invitation row and does not reopen the season. The new year is already current, so AD-4's access drop has already happened, and AD-9's null open flag stays null.
- Visual tokens stay in the design docs. Neither rule depends on them.
- Commentary is unread and unwritten by renewal. Neither rule touches it.
- Picks stay closed until the existing pre-season init, and renewal does not call it. This restates AD-9.

## Spot-checks

Checked only where these two rules could invent a mechanism or fight an existing one.

- Open: `resolveLeagueAccess` returns null when there is no membership and the email is not the superuser. A membership today is enough. AD-4 is the change, and it has one function to land in. League pages under `src/app/(app)/leagues/[leagueId]/` already call `getLeagueAccess`.
- Roster: `listLeagueRoster` queries player memberships for the league, not a season. AD-4 names the replacement filter.
- Delete: `Pick` and `LeaguePerson` cascade from `LeagueMembership`. Both `AuditLogEntry` membership relations restrict. Keeping the row is what makes past picks and the book person survive. AD-4 matches that.
- Season columns: `firstCompetitionWeek` defaults to 1. The three "start null" fields are nullable. `simulationWeekCount` is nullable. Unique season key remains `[leagueId, nflSeasonYear]`.
- Open flag: `POST` picks returns `SEASON_NOT_READY` when `preSeasonInitializedAt` is null. Pre-season init sets that timestamp and, for a test league, `simulatedCurrentWeek`. It does not write `firstCompetitionWeek`.

## Findings

None. Both adopted rules are enforceable, and neither Deferred nor another AD contradicts them.
