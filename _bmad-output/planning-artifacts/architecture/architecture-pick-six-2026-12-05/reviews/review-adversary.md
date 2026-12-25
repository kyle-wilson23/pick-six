# Adversary — League renewal spine

Spine: `ARCHITECTURE-SPINE.md` (not edited). Altitude is feature, so the units one level down are the modules in the structural seed: migration, renew command, accept transaction, season-over helper, year-read helper, history page, standings page, rename route.

Method: each unit below obeys every AD as written. A pair is a hole only when those units still cannot share one data shape, one owner, or one mutation path. A reading an AD already forbids is not a hole. An `[ASSUMPTION]` is a chosen rule, not a hole, unless two units can obey it and still diverge.

Verdict: **holes**.

---

## Holes

### H1 — Migration vs renew and access: who is a "player membership"

**Units:** Prisma backfill (`prisma/`) and the renew command plus AD-4 access (`src/lib/league/`).

**Both obey:** AD-3 says the migration writes one row "for every existing player membership on the league's then-current season," and "a superuser gets no row." The same AD writes the new year only for role `ADMIN` that already participates in the ended year. AD-4 then opens the league only with a current-season row. AD-6 invites role `MEMBER` only.

**Clash:** "Player" is not `ADMIN` and not `MEMBER`. One migration backfills only role `MEMBER` (the people AD-6 calls members, as opposed to admins) and gives the superuser nothing. The other backfills every non-superuser membership, `ADMIN` and `MEMBER`. Both satisfy the sentences. After the first cut, an admin with no backfill row is not a participant of the ended year, so renew will not write the new year for them either, and AD-4 then refuses them the league. The other build leaves the commissioner in.

The existing helpers `isLeagueParticipantRole` and `leaguePlayerMembershipWhere` already include both roles and exclude the superuser email. The spine does not name them, so a module that never opens those files still obeys the AD text.

### H2 — Standings vs the participation ledger: who is in a season year

**Units:** Standings year-read (`getLeagueStandings` shape) and the participation writers (migration, renew, accept).

**Both obey:** AD-8 reads a year that has a `Season` from `Pick`, and runs `rankBiggestLosers` for either store. It never says the row set is that year's participation. AD-3 says a participation row means that membership was in that year, including a year with no picks, and AD-6 does not write a new-year row for a `MEMBER` until accept. Neither sentence says standings must use that set.

**Clash:** One standings build keeps today's query: every current player membership, with that year's picks attached, so a zero line is a membership that exists now. The other build lists only memberships with a participation row for the selected year. A member who joins in 2026, or who has not accepted 2026, appears on the 2024 or 2026 table in the first build and is absent in the second. Both read `Pick`. The landing roster can still follow AD-4, so access and standings disagree about who is in the year.

### H3 — Two shapes for `season_participations`

**Units:** The migration that creates the table, and the renew command plus `acceptLeagueInvitation` that write it. The year-list helper has to read whichever they chose.

**Both obey:** AD-3 requires one row per membership per year, unique on membership and year. The naming convention fixes the table as `season_participations` and snake_case columns. The ER sketch links participation to `LeagueMembership` and does not link it to `Season`, but it does not forbid a season foreign key either. AD-8's book years do not need a participation row, so every year the ADs actually store has a `Season`.

**Clash:** One module makes the key `(league_membership_id, nfl_season_year)`. The other makes it `(league_membership_id, season_id)` and treats "year" as `Season.nflSeasonYear` through the existing league-year unique. Renew, accept, the backfill, and the year list cannot bind to both shapes. Uniqueness is equivalent only after the column is chosen. The spine never chooses it.

### H4 — Season-over games vs year-page games

**Units:** The season-over helper (banner and renew guard) and the year-read helper (standings, history, results).

**Both obey:** AD-5 names one function and one game read: the final week is in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season. That read is sim games for a test league and canonical games otherwise. AD-8 tells a `Season` year to be read from `Pick` and "that season's games," and a year with no `Season` to use "that year's game slate" on results. It does not name `resolveGamesForLeague`. AD-9 copies `simulationWeekCount` onto the new season and leaves the sim clock null. Production and test sharing the over-function does not say they share the page read.

**Clash:** The year helper can load `NflGame` by `nflSeasonYear`. Season-over still calls `resolveGamesForLeague`, which loads `LeagueSimGame` when `League.isTestLeague` is set. A test league's banner ends on the sim slate while standings and results score the canonical slate, or an empty one. Both units follow the sentence that governs them.

### H5 — History's season-year rows vs history's book rows

**Units:** The history page on a year that has a `Season`, and the same page on a book-only year. They are one route fed by the year helper, built as two store branches.

**Both obey:** AD-8's season sentence is "read from `Pick` and that season's games," with no membership filter. The book sentence, after the colon, is the one that says history shows this user's rows or the existing empty state. The next sentence widens biggest-loser to "either store" and does not widen the history filter. The year list is per user either way.

**Clash:** One history branch shows every `Pick` in that season (the season sentence, same store wording the standings page uses). The other shows only the signed-in user's picks (the book rule, and today's `getPersonalPickHistory`). The same control then means "my year" on an imported year and "the whole league" on a season year. AD-8 does not force one of those.

### H6 — Rename body key

**Units:** Settings name editor and `PATCH /api/leagues/[leagueId]`.

**Both obey:** AD-10 updates `League.name` only, trims, rejects blank, and rejects a name another league has. The convention says Zod parses the rename body. It does not name the property.

**Clash:** The editor can submit `{ leagueName }` while Zod accepts only `{ name }`, or the reverse. Both still write the one column. There is no existing name-patch body to copy.

### H7 — 409 `error.code` strings

**Units:** The renewal route, the name-patch route, and the dialogs that stay open on failure.

**Both obey:** The convention is `{ error: { code, message } }`, 409 for "name taken or season not over," 400 for validation, 403 for not admin. AD-6 and AD-10 pin the status and the recovery (dialog stays open, rejected name stays in the field). They do not pin `code`.

**Clash:** One route emits `SEASON_NOT_OVER` and `NAME_TAKEN`. The other emits `season_not_over` and `CONFLICT`. A client that branches on `code` treats a compliant 409 as an unknown failure. Status alone is shared. The code string is not.

---

## Pairs that failed to diverge

- **Current year.** AD-2 pins it as the greatest `Season.nflSeasonYear`. The process clock stays on NFL sync and crons. A year page that still calls `getCurrentNflSeasonYear` is disobeying, not a second legal reading. The migration's "then-current season" is that same season, not the clock.
- **Next year.** Ended year plus one, inside the renew transaction, locked by the existing `@@unique([leagueId, nflSeasonYear])`. A client-supplied year would violate AD-2.
- **New `Season` columns.** AD-9 sets `firstCompetitionWeek` to 1, copies `simulationWeekCount` for a test league, and starts `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` null. The `Season` model has no further business columns.
- **Test-league predicate on the over-check.** AD-5 already requires both "the league is a test league" and "`simulationWeekCount` is set," otherwise week 18. `League.isTestLeague` is the existing flag. Using the count alone drops the first condition, so it does not obey AD-5. The copy in AD-9 uses that same "test league." Inconsistent rows (flag false, count set) are not a second obedient definition.
- **Who may renew, who sees the banner, where it sits.** AD-5 limits the banner to a league admin or the superuser on `/leagues/[leagueId]`. AD-6 limits the command the same way and refuses it until the shared over-function is true. After success the banner waits until the new current season is over.
- **Invite cohort.** AD-6 names role `MEMBER`, participation in the ended year, no pick filter, and not the superuser email. A leftover membership with no ended-year row is outside that sentence. Admins are not invited.
- **Already-a-member rejection.** That rejection lives on `POST /api/leagues/[leagueId]/invitations`. AD-6 says renew is not that route and does not apply the rejection. The accept path AD-7 keeps upserts membership and does not reject an existing member. Adding a rejection inside accept would replace the existing path.
- **Pending-invite unique index.** Reachable members in the renew cohort have already consumed their invite: the batch route will not create a pending row for an existing member, and accept sets `consumedAt`. Insert and supersede-then-insert write the same rows for every state the ADs allow. A pending row plus a participation row is outside those states.
- **Two participation writers.** The opening diagram allows renew and accept, and only those, to write participation. Renew's rows are the new year for ended-year admins. Accept's row is the accepting user for the current year. Superuser email cannot accept (AD-7) and gets no row (AD-3). The cohorts do not overlap, and the unique key makes a double write fail closed once H3's column is chosen.
- **LeaguePerson ownership.** AD-3 forbids a second person when the membership already has one. It does not require accept to create one. `ensureLeaguePersons` creates the missing row for a player membership, and `leagueMembershipId` is unique, so a second creator cannot attach a different person to that membership. AD-8's book years are rows on this user's `LeaguePerson`, not a display-name match. Matching an unlinked person by name would add years the list sentence does not include.
- **AD-4's gate.** Membership does not grant access. Current-season participation does. Superuser access is unchanged and still cannot pick. Gating only the landing route leaves other league routes open on membership alone, which fails "only with." That is disobedience, not a second legal scope. `[ASSUMPTION]` is the chosen rule here, and it does not leave two obedient predicates.
- **Opening the new year for picks.** AD-9 leaves that to the existing pre-season init. Renewal does not call it. Deferred repeats it.
- **Resend after a committed send failure.** Deferred: the invitation row remains, a second confirm sends nothing, and a dedicated resend is not this feature. AD-6 already makes the second confirm a no-op because the new season is current and not over.
- **Store choice for a year.** A `Season` row wins over `BookRow`. Book standings use the existing standings sort. Results for a book year are that year's game slate or the existing empty state, not a re-projection of book cells onto the peer grid. Dropping `Pick` or the season's games on a season year fails the season sentence.
- **Season standings comparator.** The book path reuses the existing sort, and `rankBiggestLosers` fixes the loser order for either store. A new season-year sort is not required to make H2 diverge, and it fights the comparator the book path is told to keep.
- **Rename race, dialogs, and other columns.** AD-10 writes `League.name` only. The existing unique constraint is the race lock. One dialog is open. Renew confirm, the name editor, and permanent delete do not stack.
- **Host, mail, migration runner.** AD-11 keeps the confirm request, Resend invitation send, Prisma on Neon, and Vercel. No new provider and no new env var.
- **Year control placement and storage.** AD-8 keeps `seasonYear` on standings, history, and results only, not on the user, and a missing or unlisted value is the current season year. The list is the current year, plus earlier participation years, plus earlier book years on this user's `LeaguePerson`.
- **Commentary.** Renewal does not write `BookRow` and does not change the commentary runner. Those three pages do not read it.
