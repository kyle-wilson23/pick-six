---
title: 'Let a returning member who has not accepted review past years'
type: 'feature'
created: '2026-12-21'
status: 'done'
baseline_revision: '689257b464b809f084efdf89dafad63f83fa2bda'
review_loop_iteration: 0
followup_review_recommended: true
context: []
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Problem:** After renewal, a returning member who has not accepted still appears on Home and My Leagues, but every league URL 404s. They cannot review the years they were in, and the lists still describe the new season as theirs.

**Approach:** Open the league for that member when they have an earlier participation row or a `BookRow` on their `LeaguePerson`. Reuse the 13.1–13.3 year control. Default to their most recent listed year and omit the new season. Landing, Standings, My Picks, and Results stay open. Picks, Rules, Admin, Invites, Settings, and writes stay closed. After they accept, the normal member view returns.

## Boundaries & Constraints

**Always:**
- Current season year is the league's greatest `Season.nflSeasonYear`. Do not use `getCurrentNflSeasonYear` for year reads.
- A non-superuser with a membership and no current-year participation may open the league only when they have a participation row for an earlier year, or a `BookRow` on their `LeaguePerson`. A membership with neither still 404s and stays off Home, My Leagues, and `GET /api/leagues/joined`.
- For that returning member, the year list is earlier participation years plus earlier book years. The new season year is never listed. Missing, invalid, unlisted, or new-season `seasonYear` resolves to their most recent listed year. Each of Standings, My Picks, and Results keeps its own `seasonYear`.
- Those three pages show that year's data as Stories 13.1–13.3 define them. Weekly commentary stays off. History and the year list use this member's membership id.
- Landing shows the league title and a note that they have not joined this season and can use their invitation email to join. It links to Standings, My Picks, and Results. No roster, no renew banner, no shortcut to a closed page, no year control.
- League tabs and the More menu list only Standings, My Picks, and Results, plus the landing page. Home and My Leagues cards do not show the new season as one they are in, and show no pick or deadline status for it.
- Superuser, league admin, and accepted-member access stay unchanged. Accept still writes current-year participation on the same membership. After accept, the new season is listed and is the default.
- Keep membership, person, picks, book rows, and audit rows. Write no participation row until accept. Add no route, table, email, or env var.

**Never:**
- Do not restyle the product or change how commentary is written. Do not persist the chosen year. Do not copy a year across pages.
- Do not show the new season's standings, picks, or results to a member who has not accepted it.
- Do not treat a returning unaccepted member as a current-season participant for picks, roster, admin, or writes.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open from lists | Unaccepted member with an earlier participation or book year | League landing opens; league stays on Home, My Leagues, and joined API | No error expected |
| Default past year | Standings, My Picks, or Results with no `seasonYear`, the new season year, or a year they were not in | Page shows their most recent listed year; control omits the new season | No error expected |
| Chosen past year | `seasonYear` is a year they were in | That year's standings, own picks, and results; no commentary | No error expected |
| Closed surfaces | Picks, Rules, Admin, Invites, Settings by link or API | Those pages and their read APIs `notFound()`; write APIs keep the existing not-a-participant refusal | Existing 403 on writes |
| Ghost membership | No participation any year and no book row | League 404s and is absent from lists | Existing not-found |
| After accept | Same membership now has current-year participation | Normal member view; new season listed and default | No error expected |

</intent-contract>

## Code Map

- `src/lib/league/get-league-access.ts` — `loadLeagueAccess` (~102–122) returns `null` without greatest-year participation. Open past-year returners; still `null` for ghost memberships. Superuser skip (~102, ~247 test) stays. Add a current-season flag so role `isParticipant` (~61–62) is not enough for writes.
- `src/lib/league/get-league-access.test.ts` — “null for no current-year row” (~225) becomes open-with-past-year vs ghost-null. Keep membership undeleted.
- `src/lib/league/resolve-league-season-year.ts` — `buildLeagueSeasonYearList` always seeds current year (~39). `resolveLeagueSeasonYear` falls back to `currentSeasonYear` (~123). Add omit-current and most-recent-listed fallback. Keep accepted-member behavior.
- `src/lib/league/resolve-league-season-year.test.ts` — current-year-always and unlisted→current cases stay for accepted members; add returning-member omit/default cases.
- `src/app/(app)/leagues/[leagueId]/layout.tsx` — access gate (~20–22); `SyncAppNavLeague` only passes `isAdmin` (~30–36). Pass past-only nav state.
- `src/components/layout/AppNavLeagueContext.tsx` — `AppNavLeagueState` is `isAdmin` only (~15–20). Carry the past-only flag into tab builders.
- `src/lib/league/league-nav-tabs.ts` — `getLeagueNavTabs(isAdmin)` (~66–75) always includes Picks and Rules. Past-only tabs: standings, history, results. Update mobile helpers and `league-nav-tabs.test.ts`.
- `src/components/league/LeagueNavShell.tsx` (~101–119) and `src/components/layout/MobileBottomNav.tsx` (~70–71) — consume the new tab set.
- `src/app/(app)/leagues/[leagueId]/page.tsx` — landing always loads roster (~53) and `LeagueHubQuickActions` Picks/Standings/Results (~104–108). Past-only: title, not-joined note, links to Standings/My Picks/Results; hide roster, renew banner, Picks shortcut.
- `src/components/league/LeagueHubQuickActions.tsx` — hardcoded Picks shortcut (~21–25). Allow a past-only action set.
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` — “throws not found for a member with no current-year row” (~707) must open past-year returners and still 404 ghosts.
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` (~46–55), `history/page.tsx` (~52–79), `results/page.tsx` (~43–53) — pass membership id and returning-member list/resolve flags. History must load personal picks for this member; do not key that on current-season `isParticipant`.
- Matching `page.test.tsx` files — add default/new-season/unlisted fallback to most recent listed year; keep accepted-member current-year default.
- `src/components/league/SeasonYearSelect.tsx` — reuse as-is; pages pass filtered `years` and resolved `value`.
- Closed pages: `picks/page.tsx` (~39–41), `rules/page.tsx` (~24–27), `invites/page.tsx` (~26–28), `admin/page.tsx` (~52–54), `settings/page.tsx` (~53–55). After access opens, these must still `notFound()` without current-year participation.
- `src/app/api/leagues/[leagueId]/picks/route.ts` — POST uses `access?.isParticipant` (~214–215). GET uses `buildLeaguePicksWeekView` membership only (~63–74 in `src/lib/picks/build-league-picks-week-view.ts`). GET `notFound()`/404s unaccepted members. POST keeps the existing FORBIDDEN copy (~230).
- `src/lib/league/require-league-admin.ts` (~22–30) — admin APIs stay closed unless current-season admin access remains.
- `src/lib/league/list-joined-leagues.ts` — lists every membership (~54–64). Keep past-year returners; drop ghosts; mark not-in-current-season so cards do not use `describeSeasonForParticipant` current-season copy.
- `src/components/league/HomeLeagueCards.tsx` (~50–55) and `src/app/(app)/my-leagues/page.tsx` (~67–69) — current-season line. Past-only cards must not present the new season as joined.
- `src/app/api/leagues/joined/route.ts` — still lists the league; no new route.
- `src/lib/accept-league-invitation.ts` and `upsert-current-year-participation.ts` — leave writes unchanged. Update `accept-league-invitation.test.ts` “hides the league…” (~373): access opens before accept, full participant after.
- `src/lib/commentary/member-surface.test.ts` — keep year-helper, book, and commentary guards.
- `src/lib/league/list-league-roster.ts` — current-year roster stays; landing simply does not render it for past-only members.

## Tasks & Acceptance

**Execution:**
- `src/lib/league/get-league-access.ts` -- open past-year returners and expose current-season participation -- layout and pages can tell review access from membership this season
- `src/lib/league/get-league-access.test.ts` -- past-year open, ghost null, accepted/superuser unchanged -- access matrix
- `src/lib/league/resolve-league-season-year.ts` -- omit current year and default to most recent listed year for unaccepted members -- year control never shows a season they did not join
- `src/lib/league/resolve-league-season-year.test.ts` -- returning-member list and fallback; accepted-member current default unchanged -- helper contract
- `src/app/(app)/leagues/[leagueId]/layout.tsx` -- pass past-only nav state -- tabs match closed pages
- `src/components/layout/AppNavLeagueContext.tsx` -- carry past-only flag -- client nav can hide closed tabs
- `src/lib/league/league-nav-tabs.ts` -- past-only tab set and mobile helpers -- only Standings, My Picks, Results
- `src/lib/league/league-nav-tabs.test.ts` -- past-only tabs and More menu -- nav contract
- `src/components/league/LeagueNavShell.tsx` -- render past-only tabs -- desktop nav
- `src/components/layout/MobileBottomNav.tsx` -- past-only bottom bar and More menu -- mobile nav
- `src/app/(app)/leagues/[leagueId]/page.tsx` -- past-only landing copy and links -- FR9 landing
- `src/components/league/LeagueHubQuickActions.tsx` -- past-only shortcuts -- no Picks link
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` -- open past-year returner; ghost 404; landing hides roster and closed shortcuts -- landing surface
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` -- returning-member year list and default -- standings review
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` -- membership id and personal history for past-only members -- My Picks review
- `src/app/(app)/leagues/[leagueId]/results/page.tsx` -- returning-member year list and default -- results review
- `src/app/(app)/leagues/[leagueId]/standings/page.test.tsx` -- default and new-season year fall back to most recent listed year -- standings page
- `src/app/(app)/leagues/[leagueId]/history/page.test.tsx` -- same fallback and personal history load -- My Picks page
- `src/app/(app)/leagues/[leagueId]/results/page.test.tsx` -- same fallback -- Results page
- `src/app/(app)/leagues/[leagueId]/picks/page.tsx` -- `notFound()` without current-season participation -- closed Picks
- `src/app/(app)/leagues/[leagueId]/rules/page.tsx` -- `notFound()` without current-season participation -- closed Rules
- `src/app/(app)/leagues/[leagueId]/invites/page.tsx` -- `notFound()` without current-season participation -- closed Invites
- `src/app/(app)/leagues/[leagueId]/admin/page.tsx` -- `notFound()` without current-season admin access -- closed Admin
- `src/app/(app)/leagues/[leagueId]/settings/page.tsx` -- `notFound()` without current-season admin access -- closed Settings
- `src/app/api/leagues/[leagueId]/picks/route.ts` -- GET 404s unaccepted members; POST keeps existing FORBIDDEN -- Picks API
- `src/lib/picks/build-league-picks-week-view.ts` -- require current-season participation for non-superusers -- GET picks cannot leak the new season
- `src/lib/league/require-league-admin.ts` -- keep admin APIs closed without current-season access -- write/admin APIs
- `src/lib/league/list-joined-leagues.ts` -- keep past-year returners, drop ghosts, mark not-in-current-season -- lists
- `src/lib/league/list-joined-leagues.test.ts` -- ghost omitted; past-year returner kept -- list helper
- `src/components/league/HomeLeagueCards.tsx` -- past-only card copy -- Home card
- `src/app/(app)/my-leagues/page.tsx` -- past-only card copy -- My Leagues card
- `src/app/api/leagues/joined/route.ts` -- league still listed for past-year returners -- joined API
- `src/lib/accept-league-invitation.test.ts` -- access before accept is past-only; after accept is full member -- accept path
- `src/lib/commentary/member-surface.test.ts` -- keep commentary and book guards -- 13.1–13.3 surfaces stay clean

**Acceptance Criteria:**
- Given a renewed league and an unaccepted non-superuser with an earlier participation or book year, when they open the league from Home, My Leagues, or a direct link, then the league opens, stays in those lists and `GET /api/leagues/joined`, and their membership and book rows remain.
- Given that member, when they open Standings, My Picks, or Results with no `seasonYear`, the new season year, or a year they were not in, then the page shows their most recent listed year, the control omits the new season, and each page keeps its own year.
- Given that member opens a year they were in, when the page renders, then they see that year's standings, own picks, and results as 13.1–13.3 define them, and weekly commentary is not read.
- Given that member opens the landing page, when it renders, then it shows the league title, a not-joined note that points at the invitation email, and links to Standings, My Picks, and Results, with no roster, renew banner, or closed-page shortcut.
- Given that member, when they try Picks, Rules, Admin, Invites, or Settings by link or API, then those pages and read APIs `notFound()`, write APIs keep the existing not-a-participant refusal, and tabs plus More list only Standings, My Picks, and Results plus landing.
- Given that member's Home or My Leagues card, when it renders, then it does not show the new season as one they are in and shows no pick or deadline status for it.
- Given that member accepts, when they open the league again, then they get the normal member view, the new season is listed and default, and Story 13.1 applies unchanged.
- Given a membership with no participation row for any year and no `BookRow` on its person, when that person opens the league, then they still cannot, and the league is not in their lists.
- Given the superuser, a league admin, or a member who accepted, when they open the league, then their access is unchanged.
- Given this story is finished, when stored data is checked, then no league, membership, person, pick, book, or audit row was deleted, no participation row was written for the unaccepted member, and no new route, table, email, or env var was added.

## Spec Change Log

## Review Triage Log

### 2026-12-21 — Review pass
- verdicts: 35 findings — high 0, medium 14, low 15, false 6, maybe-false 0
- findings:
  - `[medium]` `[patch]` Returning admin can still DELETE the league — Fix applied: DELETE now refuses unless the caller is the superuser or has current-season admin access.
  - `[medium]` `[patch]` Access opens on any `BookRow`, including the current year — Fix applied: past-year review counts only book years strictly earlier than the current season.
  - `[false]` `[reject]` Joined-list visibility uses the NFL clock — `inCurrentSeason` uses each league’s greatest `Season.nflSeasonYear`; the clock argument only loads the pre-existing season chunk.
  - `[low]` `[reject]` Joined API still serializes `currentSeason` for past-only rows — the named card surface uses `inCurrentSeason`, and the API now also returns that flag.
  - `[false]` `[reject]` `resolveLeagueAccess` treats role as current-season participation — production access goes through `loadLeagueAccess`, which overwrites the flag.
  - `[low]` `[reject]` History and Results tests do not assert book year 2023 in the control — the shared year helper lists earlier book years, and Standings already asserts 2023.
  - `[low]` `[reject]` History and Results do not test unlisted-year fallback — they share `resolveLeagueSeasonYear`, and Standings covers unlisted fallback.
  - `[low]` `[reject]` Book-only landing and cards are untested — access and list helpers already open book-only returners; landing uses the same past-only flag.
  - `[low]` `[reject]` GET picks route test stubs a 404 — `buildLeaguePicksWeekView` already asserts the current-season 404.
  - `[low]` `[reject]` Landing copy is not the shared constant — both strings are the same sentence today.
  - `[low]` `[reject]` Past-only admin Results still pass `callerRole` ADMIN — earlier years are finalized, so admin unrevealed-week rules do not change those results.
  - `[low]` `[reject]` Nav can flash full tabs before context sync — closed pages still 404, and the same pre-sync gap already existed for admin tabs.
  - `[low]` `[reject]` `member-surface.test.ts` does not scan every year-helper flag — page tests already require the returning-member year behavior.
  - `[low]` `[reject]` `require-league-admin.test.ts` has no accepted-admin success case — existing admin routes still use that helper, and closed-page tests will add the accepted-admin open path.
  - `[false]` `[reject]` `mapMembershipsToJoinedRows` defaults `inCurrentSeason` to true — the only production caller always sets the flag.
  - `[medium]` `[patch]` Book-row access ignores season year — Fix applied: same earlier-year book filter as the access finding.
  - `[medium]` `[patch]` Joined lists treat any book year as past-only evidence — Fix applied: lists require a book year strictly earlier than the league current season.
  - `[medium]` `[patch]` Past-only landing does not 404 an empty year list — Fix applied: past-only landing `notFound()`s when the omitted-current year list is empty.
  - `[medium]` `[patch]` Past-only nav is never observed at layout or shell — Fix applied: `LeagueNavShell.test.tsx` asserts past-only tabs are only Standings, History, and Results.
  - `[medium]` `[patch]` My Leagues past-only card copy is untested — Fix applied: `my-leagues/page.test.tsx` asserts the not-joined copy.
  - `[medium]` `[patch]` Closed pages only assert the past-only 404 — Fix applied: accepted-member and accepted-admin open cases added for the five closed pages.
  - `[medium]` `[patch]` Picks POST accepted-member save is untested — Fix applied: POST with current-season participation gets past the 403 gate.
  - `[medium]` `[patch]` Picks week-view current-season check is only tested on the 404 path — Fix applied: accepted-member and superuser cases added.
  - `[medium]` `[patch]` Empty past-only year-list 404 is untested on the three review pages — Fix applied: Standings, History, and Results now assert that 404.
  - `[medium]` `[patch]` Joined-list current-season marking is not pinned to the league’s greatest season year — Fix applied: list test uses clock 2026 and league season 2025.
  - `[medium]` `[patch]` Book-row access can open a league with no reviewable years — Fix applied: current-year-only book row no longer opens access.
  - `[false]` `[reject]` Home admin card still describes the current season — renewal keeps league admins as current-season participants, so that card stays the unchanged admin view.
  - `[low]` `[reject]` GET picks route test cannot observe the week-view check — same as the earlier GET stub finding.
  - `[false]` `[reject]` Sprint status still says backlog during review — sprint write-back happens after the run completes.
  - `[low]` `[reject]` Intent-alignment surface split: several outer surfaces are proven through helpers or mocked page access — the story surfaces that this pass found unverified are already routed as verification patches.
  - `[medium]` `[patch]` Intent alignment: access and lists treat any `BookRow` as enough — Fix applied: same earlier-year book filter.
  - `[false]` `[reject]` Past-only members remain `isParticipant` by role — closed pages and pick writes key off `hasCurrentSeasonParticipation`.
  - `[low]` `[reject]` After-accept reopen is not a full page visit — accept still writes current-year participation, and accepted-member year defaults remain covered by 13.1–13.3 tests.
  - `[low]` `[reject]` Stored-data unchanged is not asserted — this story adds no deletes and no participation write before accept.
  - `[low]` `[reject]` Commentary absence is not re-asserted on returning-member page renders — `member-surface.test.ts` still forbids commentary on those pages.

## Design Notes

Open-league access and current-season participation are different. A returning member can read past years while `isParticipant` by role would otherwise let pick writes through. Closed pages and write APIs must check current-season participation, not role alone.

History and Results currently pass `membershipId` only when `access.isParticipant`. Past-only review still needs that membership id for the year list and personal history.

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including access, year-list, landing, nav, lists, closed pages, and 13.1–13.3 year-review cases

**Manual checks (if no CLI):**
- Sign in as an unaccepted returning member, open the league from Home, switch a past year on Standings, and confirm Picks 404s and the card does not describe the new season as joined.

## Auto Run Result

A returning member who has not accepted the new season can open the league, stay on Home and My Leagues, and review earlier participation or book years on Standings, My Picks, and Results. The new season is omitted and the default is their most recent listed year. Landing shows a not-joined note and links to those three pages. Picks, Rules, Admin, Invites, Settings, and writes stay closed until they accept. Ghost memberships still cannot open the league or appear in lists.

Files changed:
- `_bmad-output/implementation-artifacts/spec-13-4-let-a-returning-member-who-has-not-accepted-review-past-years.md` — story spec, review log, and result
- `src/lib/league/get-league-access.ts` — open past-year returners and expose current-season participation
- `src/lib/league/get-league-access.test.ts` — past-year open, earlier book year, ghost null
- `src/lib/league/resolve-league-season-year.ts` — omit current year and default to most recent listed year
- `src/lib/league/resolve-league-season-year.test.ts` — returning-member list and fallback
- `src/app/(app)/leagues/[leagueId]/layout.tsx` — pass past-only nav state
- `src/components/layout/AppNavLeagueContext.tsx` — carry past-only flag
- `src/lib/league/league-nav-tabs.ts` — past-only tab set
- `src/lib/league/league-nav-tabs.test.ts` — past-only tabs and More menu
- `src/components/league/LeagueNavShell.tsx` — render past-only tabs
- `src/components/league/LeagueNavShell.test.tsx` — past-only rendered tabs
- `src/components/layout/MobileBottomNav.tsx` — past-only bottom bar and More menu
- `src/app/(app)/leagues/[leagueId]/page.tsx` — past-only landing copy, links, and empty-year 404
- `src/components/league/LeagueHubQuickActions.tsx` — past-only shortcuts
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` — open past-year returner; ghost 404
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` — returning-member year list and default
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` — membership id and personal history for past-only members
- `src/app/(app)/leagues/[leagueId]/results/page.tsx` — returning-member year list and default
- `src/app/(app)/leagues/[leagueId]/standings/page.test.tsx` — returning-member year cases
- `src/app/(app)/leagues/[leagueId]/history/page.test.tsx` — returning-member year and history cases
- `src/app/(app)/leagues/[leagueId]/results/page.test.tsx` — returning-member year cases
- `src/app/(app)/leagues/[leagueId]/picks/page.tsx` — 404 without current-season participation
- `src/app/(app)/leagues/[leagueId]/rules/page.tsx` — 404 without current-season participation
- `src/app/(app)/leagues/[leagueId]/invites/page.tsx` — 404 without current-season participation
- `src/app/(app)/leagues/[leagueId]/admin/page.tsx` — 404 without current-season admin access
- `src/app/(app)/leagues/[leagueId]/settings/page.tsx` — 404 without current-season admin access
- `src/app/(app)/leagues/[leagueId]/past-only-closed-pages.test.tsx` — closed-page 404 and accepted open cases
- `src/app/api/leagues/[leagueId]/picks/route.ts` — POST requires current-season participation
- `src/app/api/leagues/[leagueId]/picks/route.test.ts` — GET 404 and POST refusal/open cases
- `src/lib/picks/build-league-picks-week-view.ts` — GET picks 404s unaccepted members
- `src/lib/picks/build-league-picks-week-view.test.ts` — 404, accepted member, and superuser cases
- `src/lib/league/require-league-admin.ts` — admin APIs require current-season access
- `src/lib/league/require-league-admin.test.ts` — refuse admin without current-season participation
- `src/app/api/leagues/[leagueId]/route.ts` — DELETE requires current-season admin access
- `src/lib/league/list-joined-leagues.ts` — keep past-year returners, drop ghosts, mark not-in-current-season
- `src/lib/league/list-joined-leagues.test.ts` — list visibility and league-year marking
- `src/lib/league/describe-season-for-participant.ts` — past-only card copy
- `src/components/league/HomeLeagueCards.tsx` — past-only Home card copy
- `src/components/league/HomeLeagueCards.test.tsx` — Home card not-joined copy
- `src/app/(app)/my-leagues/page.tsx` — past-only My Leagues card copy
- `src/app/(app)/my-leagues/page.test.tsx` — My Leagues not-joined copy
- `src/app/api/leagues/joined/route.ts` — serialize `inCurrentSeason`
- `src/lib/accept-league-invitation.test.ts` — access before accept is past-only; after accept is full member
- `src/lib/commentary/member-surface.test.ts` — keep commentary and book guards

Review findings breakdown:
- Patches applied: 14 medium entries — DELETE current-season admin gate; earlier-year book filter on access and lists; landing empty-year 404; nav shell, My Leagues, closed-page open, picks POST/GET, empty review-year 404, and league-year list tests. Patched counts by verdict: high 0, medium 14, low 0.
- Deferred: none
- Rejected: joined API currentSeason payload; History/Results book-year assertion; unlisted fallback on History/Results; book-only landing coverage; GET picks route stub; duplicated landing copy; past-only admin Results callerRole; nav first-paint flash; member-surface flag scan; require-admin success case; GET route mock; intent surface split; after-accept full reopen; stored-data assertion; commentary re-assert. False: clock-year visibility; resolveLeagueAccess default; mapper default; Home admin card; sprint backlog during review; isParticipant by role.

Follow-up review recommendation: true. Fourteen medium patches landed in this pass. Unverified risk: a signed-in returning-member browser visit was not completed.

Verification: `npm test` — 198 files, 1393 tests passed after patches. Signed-in browser click-through was not completed.

Residual risks: nav can briefly show the full tab set before league context syncs; a signed-in returning-member visit still needs a manual check.
