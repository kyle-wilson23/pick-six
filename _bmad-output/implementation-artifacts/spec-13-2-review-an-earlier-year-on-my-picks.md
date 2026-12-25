---
title: 'Review an earlier year on My Picks'
type: 'feature'
created: '2026-12-20'
status: 'done'
baseline_revision: '4ab5d76fda62402a6832f449f286076df2201edf'
review_loop_iteration: 0
followup_review_recommended: true
context: []
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Problem:** My Picks always shows the NFL clock year and cannot open an earlier participation year or a book-only year. Members cannot review the picks they made that season.

**Approach:** Reuse the league year helper and Season select from Standings. Mount that select on My Picks only among the remaining member pages. A year with a `Season` row reads this user's picks. A year with no `Season` row reads this user's `BookRow`s. Results stay on the NFL clock.

## Boundaries & Constraints

**Always:**
- Current season year is the league's greatest `Season.nflSeasonYear`. Do not call `getCurrentNflSeasonYear` on History or in the year helpers. Do not change that clock helper.
- Reuse `listLeagueSeasonYears`, `parseSeasonYearSearchParam`, `resolveLeagueSeasonYear`, and `leagueHasSeasonYear`. Year list rules stay as shipped in 13.1. The list is not stored on the user.
- Missing, invalid, or unlisted `seasonYear` resolves to the current season year. The chosen year lives only in History's `seasonYear` query param. Standings and Results keep their own pages and do not receive this param.
- Season year: `getPersonalPickHistory` reads that year's picks for this membership only. Book year: list only this user's book rows for that year, mapped into `PersonalPickHistory`. Summary counts scored outcomes and sums `points`. Book rows have no anti-jailed flag, so `antiJailedBonus` is false. A book row with no team still appears, with week, result, and points. Empty data keeps the year in the control and uses `PickHistoryTable`'s existing empty copy.
- Superuser with no membership: year list is the current year only; history stays the existing empty object and does not query picks or book rows. If the league has no `Season` row, History `notFound()`s, matching Standings.
- Year control: same Season select as Standings — accessible name "Season", title **My Picks**, title-row end-aligned `Stack`. Choosing a year navigates to `/leagues/{leagueId}/history?seasonYear={year}`. Standings still navigates to Standings. Each page keeps its own live-region storage so a History year change does not announce on Standings. Below `md` (768px) the title takes the first line and the control wraps under it, still end-aligned. `loading.tsx` is title plus first-block skeleton and no year control.
- Update `member-surface.test.ts` so History may use the year helper and a book reader. Results still require `getCurrentNflSeasonYear` and still forbid book reads. `get-personal-pick-history.ts` still forbids `BookRow`. Commentary runner and spec stay untouched. No `BookRow` writes. No deletes.

**Never:**
- Do not mount the year control on Results, Picks, Rules, Admin, Invites, Settings, or the landing page. Do not change Results data wiring in this story. Do not copy a year from Standings onto History.
- Do not implement Story 13.4. A non-superuser without current-year participation still gets `notFound()` from `loadLeagueAccess`.
- Do not restyle the theme. Do not add a route, table, email, or env var. Do not persist the year on the user.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Default year | No `seasonYear`, or year not in this user's list | Control shows current season year; this user's picks for that year | No error expected |
| Earlier participation year | `seasonYear` is an earlier year with a participation row and a `Season` row | Only this user's picks for that year | No error expected |
| Book-only year | Year has no `Season` row; user has book rows | Only this user's book rows for that year | No error expected |
| Membership year, no picks | Year is listed; no picks or book rows | Year stays listed; existing empty history copy | No error expected |
| Superuser | No membership | List is the current year only; empty history | No error expected |
| Unaccepted returning member | No current-year participation | League still 404s | Existing access gate |

</intent-contract>

## Code Map

- `src/app/(app)/leagues/[leagueId]/history/page.tsx` — `getCurrentNflSeasonYear` (~29) and `getPersonalPickHistory` (~31–36); title **My Picks** (~51–53); no `searchParams`. Non-participant gets empty history (~30–36). Add year resolve, title-row control, season vs book branch. No `TestLeagueBanner` today; leave that.
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` — 13.1 pattern: current year (~41–44), year list/resolve (~46–56), `leagueHasSeasonYear` (~58–61), title-row `SeasonYearSelect` (~77–88). Mirror this on History.
- `src/app/(app)/leagues/[leagueId]/standings/loading.tsx` — title + first-block skeleton, no select (~43–62). History has no `loading.tsx`; add one in this shape.
- `src/lib/league/resolve-league-season-year.ts` — reuse as-is: `getLeagueCurrentSeasonYear`, `listLeagueSeasonYears`, parse/resolve, `leagueHasSeasonYear`.
- `src/components/league/SeasonYearSelect.tsx` — hardcoded Standings `push` (~105) and `standingsSeasonYear` storage (~10, ~36–37). Generalize surface so History stays on History; keep Standings behavior and tests.
- `src/components/league/SeasonYearSelect.test.tsx` — Standings navigation (~65–71). Keep that case; add History navigation.
- `src/lib/scoring/get-personal-pick-history.ts` — pick reader; empty when no `Season` (~34–38). Leave as the season-year path. Types `PersonalPickHistory` / `PickHistoryEntry` (~5–20) are the table contract.
- `src/lib/scoring/get-book-year-standings.ts` — book query pattern (~66–87). Personal book history scopes to this membership's `LeaguePerson`.
- `src/components/history/PickHistoryTable.tsx` — empty copy (~157–161); team cell requires abbreviation/name (~121–154). Allow a book row with no team without dropping the row.
- `src/lib/commentary/week-view.ts` — book team may be null (~147). Do not import commentary into History.
- `src/lib/commentary/member-surface.test.ts` — History still requires `getCurrentNflSeasonYear` and forbids `BookRow` (~43–56). Update History only.
- `src/lib/league/get-league-access.ts` — greatest-year participation gate (~103–122). Leave unchanged.
- `src/app/(app)/leagues/[leagueId]/results/page.tsx` — leave on `getCurrentNflSeasonYear` (~30).
- `src/app/(app)/leagues/[leagueId]/standings/page.test.tsx` — page-test pattern for default/earlier/book/unlisted/empty/superuser.
- `prisma/schema.prisma` — `LeaguePerson` (~402–417), `BookRow` week/outcome/points/optional team (~420–436).

## Tasks & Acceptance

**Execution:**
- `src/components/league/SeasonYearSelect.tsx` -- navigate on the mounting page's route; isolate live-region storage per page; keep Standings URL -- one control for 13.1–13.3 without copying years
- `src/components/league/SeasonYearSelect.test.tsx` -- Standings still pushes Standings; History pushes History -- per-page year stays on that page
- `src/lib/scoring/get-personal-book-pick-history.ts` -- read this membership's book rows for the year into `PersonalPickHistory` -- book years use the same table
- `src/lib/scoring/get-personal-book-pick-history.test.ts` -- membership scope, mapping, missing team, empty year, query `where` -- book history stays this user's rows
- `src/components/history/PickHistoryTable.tsx` -- render a row whose team is absent -- book rows without a team still list
- `src/components/history/PickHistoryTable.test.tsx` -- missing-team row still shows week, result, and points -- table contract covers book rows
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` -- resolve year, load pick or book history, render control -- My Picks is the surface
- `src/app/(app)/leagues/[leagueId]/history/page.test.tsx` -- default year, earlier year, book year, unlisted year, empty year, superuser, access 404, no commentary -- page behavior, not a source scan
- `src/app/(app)/leagues/[leagueId]/history/loading.tsx` -- title and first-block skeleton, no select -- control waits for the year list
- `src/lib/commentary/member-surface.test.ts` -- History no longer requires the clock helper; Results still does -- guardrail matches this story

**Acceptance Criteria:**
- Given My Picks with no `seasonYear` or an unlisted year, when the page loads, then the title is **My Picks**, the Season control shows the current season year, and the list includes a participation or book year for this user and omits a year they were not in.
- Given they choose a year on My Picks, when the page updates, then only History changes through `seasonYear`, Standings and Results stay unchanged, and a polite live region announces `Showing {year}.`
- Given a chosen year with a `Season` row, when My Picks renders, then it lists only this user's picks for that year.
- Given a chosen year with no `Season` row, when My Picks renders, then it lists only this user's book rows for that year.
- Given a listed year with no picks and no book rows, when the page renders, then the year stays in the control and the existing empty history state is used.
- Given My Picks, when it renders, then weekly commentary is not read and no `BookRow` is written.
- Given the year control, when it is shown, then it sits on the title row, end-aligned, named "Season", wraps under the title below 768px, and is absent from Results, Picks, Rules, Admin, Invites, Settings, and the landing page.
- Given My Picks is loading, when the page first paints, then the skeleton matches the title and first block and the year control is absent.

## Spec Change Log

## Review Triage Log

### 2026-12-20 — Review pass
- verdicts: 29 findings — high 0, medium 11, low 4, false 14, maybe-false 0
- findings:
  - `[false]` `[reject]` `useSyncExternalStore` subscribe callback is recreated each render — the existing Standings announcement rerender still shows `Showing 2024.`, so the live region is not dropped.
  - `[medium]` `[patch]` History/Standings live-region storage isolation was untested — `SeasonYearSelect.test.tsx` now mounts History, changes the year, then mounts Standings and expects no announcement.
  - `[low]` `[reject]` Teamless book rows render a blank Team cell — the spec requires the row to keep week, result, and points; a dash would be extra UI. Everyday pick rows still have a team.
  - `[medium]` `[patch]` Personal book-history tests did not pin Prisma `select` — the query test now asserts `weekNumber`, `outcome`, `points`, and team `abbreviation`/`name`.
  - `[low]` `[reject]` History page tests skip invalid `seasonYear`, signed-out, empty book year, and similar extras — parse helper already covers invalid values; default/unlisted/empty/superuser/404 cases are on the page; adding the rest is extra guard work.
  - `[false]` `[reject]` Empty My Picks still uses first-submission copy — the spec requires the existing empty history state.
  - `[medium]` `[patch]` History loading skeleton and missing Season control were untested — added `history/loading.test.tsx` asserting the busy main, skeleton, and no Season combobox. The table-row skeleton matches the Standings first-block pattern.
  - `[low]` `[reject]` `member-surface.test.ts` does not scan History for `BookRow` writes or add the book reader to the commentary scan — History is allowed to read book rows; the page has no writes; commentary remains forbidden on the History page source.
  - `[false]` `[reject]` History commentary test only checks rendered text — `member-surface.test.ts` still source-scans History for `runCommentary` and `loadCommentaryWeekView`.
  - `[false]` `[reject]` Spec I/O matrix omits invalid `seasonYear` — Always already says invalid years resolve to the current year; editing the spec is rejected.
  - `[medium]` `[patch]` Superuser with membership listed earlier years while history stayed empty — non-participants now pass `membershipId: null`, so the year list is the current year only.
  - `[false]` `[reject]` Season row deleted after `leagueHasSeasonYear` succeeds — no reachable Season delete during a History read was shown.
  - `[false]` `[reject]` Season row created after `leagueHasSeasonYear` fails — no reachable Season insert during a History read was shown.
  - `[medium]` `[patch]` History year change did not have to announce `Showing {year}.` — `SeasonYearSelect.test.tsx` now rerenders the History surface and expects `Showing 2024.`
  - `[medium]` `[patch]` History and Standings live-region storage could share a key without a failing test — same isolation test as the Blind Hunter storage finding.
  - `[medium]` `[patch]` History loading UI could show the Season control without a failing test — same `history/loading.test.tsx` as the loading finding above.
  - `[medium]` `[patch]` My Picks title-row wrap and end alignment were untested — `history/page.test.tsx` now asserts column below `md`, row from `md`, and `flex-end` on the control stack.
  - `[false]` `[reject]` Page tests mock auth and readers rather than a live visit — that is this repo's page-test surface; helper tests pin membership-scoped book queries.
  - `[false]` `[reject]` Choosing a year on My Picks does not open Standings or Results afterward — History and Standings navigation tests assert each surface's own `seasonYear` URL.
  - `[false]` `[reject]` Keyboard tests still mount the default Standings surface — the control is shared; History navigation is covered on the History surface.
  - `[medium]` `[patch]` Title-row wrap untested on the intent surface — same layout assertions as the verification-gap wrap finding.
  - `[medium]` `[patch]` Live region `Showing {year}.` untested on History — same History announcement test as the verification-gap announcement finding.
  - `[false]` `[reject]` Year control absence on other member pages is untested — those pages were not changed and still have no year control.
  - `[medium]` `[patch]` Loading skeleton untested on first paint — same loading test as above.
  - `[false]` `[reject]` Returning-member access is unimplemented — Story 13.4 is a later story; missing access still 404s.
  - `[false]` `[reject]` Results still uses the NFL clock — Story 13.3 owns Results year review.
  - `[false]` `[reject]` Sprint status still says backlog during review — sprint write-back happens after the run completes.
  - `[low]` `[reject]` Teamless book row is not exercised on the History page visit — helper and table tests cover the missing-team row; the page mocks the reader.
  - `[false]` `[reject]` "Only this user's" data is asserted at mock-call and Prisma `where` — the book reader pins `leagueMembershipId`, and the page passes this membership id.

## Auto Run Result

My Picks can open an earlier participation year or a book-only year. Current year is the league's greatest `Season.nflSeasonYear`. The Season control lives on My Picks with its own `seasonYear` param. A year with a `Season` row lists this user's picks. A year with no `Season` row lists this user's book rows. Results stay on the NFL clock. Returning-member access is unchanged.

Files changed:
- `_bmad-output/implementation-artifacts/spec-13-2-review-an-earlier-year-on-my-picks.md` — story spec, review log, and result
- `src/components/league/SeasonYearSelect.tsx` — per-page navigation and live-region storage
- `src/components/league/SeasonYearSelect.test.tsx` — History navigation, announcement, and storage isolation
- `src/lib/scoring/get-personal-book-pick-history.ts` — this membership's book rows as pick history
- `src/lib/scoring/get-personal-book-pick-history.test.ts` — query scope, mapping, missing team
- `src/lib/scoring/get-personal-pick-history.ts` — nullable team fields on history entries
- `src/components/history/PickHistoryTable.tsx` — teamless rows still show week, result, and points
- `src/components/history/PickHistoryTable.test.tsx` — missing-team row
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` — year param, control, pick or book history
- `src/app/(app)/leagues/[leagueId]/history/page.test.tsx` — default year, earlier year, book year, empty year, layout
- `src/app/(app)/leagues/[leagueId]/history/loading.tsx` — title and first-block skeleton, no select
- `src/app/(app)/leagues/[leagueId]/history/loading.test.tsx` — loading paint has no Season control
- `src/lib/commentary/member-surface.test.ts` — History year helper and book reader allowed

Review findings breakdown:
- Patches applied: 6 entries — History announcement; storage isolation; loading test; title-row layout; book `select` pin; non-participant current-year list. Patched counts by verdict: high 0, medium 6, low 0.
- Deferred: none
- Rejected: unstable subscribe announcement miss; blank team cell; extra page-test cases; existing empty copy; book-write scan; commentary text-only test; spec matrix edit; Season-row races; mocked page tests; cross-page open; shared keyboard surface; other-page control scan; 13.4; Results clock; sprint backlog during review; teamless page visit; mock-surface membership checks

Follow-up review recommendation: true. Six medium verification and access-list patches landed in this pass. Unverified risk: a signed-in browser switch of the My Picks Season year, including wrap below 768px and that Standings keeps its own year.

Verification: `npm test` — 189 files, 1329 tests passed after patches. Signed-in browser click-through was not completed.

Residual risks: empty history copy still says first submission on an earlier year; a book row with no team shows a blank Team cell; Story 13.4 still 404s unaccepted returning members.

## Design Notes

Season vs book is decided by whether a `Season` row exists for that league and year, not by whether this user has picks. A live year with zero picks stays on the pick path and the existing empty copy.

`SeasonYearSelect` currently always pushes Standings. History must pass its own surface so a year change cannot rewrite Standings' query param.

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including year-select navigation, personal book history, History page, and member-surface cases

**Manual checks (if no CLI):**
- Open `/leagues/[leagueId]/history`, confirm the Season select, switch to an earlier listed year, and confirm Standings still shows its own year.
