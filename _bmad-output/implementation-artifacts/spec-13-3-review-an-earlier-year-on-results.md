---
title: 'Review an earlier year on results'
type: 'feature'
created: '2026-12-20'
status: 'done'
baseline_revision: '761da2f6c94de1ef52215efd65c8160a34599dd4'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Problem:** Results always shows the NFL clock year and cannot open an earlier participation year or a book-only year. Members cannot review that season's league results, including a test league's own slate.

**Approach:** Reuse the league year helper and Season select from Standings and My Picks. Mount that select on Results. Pass the chosen year into `getLeaguePeerPickHistory`, which already reads that league and year through `resolveGamesForLeague`. A missing slate or a year with no `Season` row keeps the existing empty results state. Results does not read `BookRow`.

## Boundaries & Constraints

**Always:**
- Current season year is the league's greatest `Season.nflSeasonYear`. Do not call `getCurrentNflSeasonYear` on Results or in the year helpers. Do not change that clock helper.
- Reuse `listLeagueSeasonYears`, `parseSeasonYearSearchParam`, `resolveLeagueSeasonYear`, and `getLeagueCurrentSeasonYear`. Year list rules stay as shipped in 13.1. The list is not stored on the user.
- Missing, invalid, or unlisted `seasonYear` resolves to the current season year. The chosen year lives only in Results' `seasonYear` query param. Standings and My Picks keep their own pages and do not receive this param.
- `getLeaguePeerPickHistory` reads that league and year. It already calls `resolveGamesForLeague`, so a test league stays on its sim slate. A year with no `Season` row, or a season whose slate is absent, returns empty weeks. Results does not read `BookRow`. Empty data keeps the year in the control and uses `LeagueResultsTable`'s existing empty copy.
- Superuser with no membership: year list is the current year only; Results still loads peer history for that current year. If the league has no `Season` row, Results `notFound()`s, matching Standings and My Picks.
- Year control: same Season select as Standings — accessible name "Season", title **League Results**, title-row end-aligned `Stack`. Choosing a year navigates to `/leagues/{leagueId}/results?seasonYear={year}`. Standings and History still navigate to their own routes. Each page keeps its own live-region storage so a Results year change does not announce on Standings or History. Below `md` (768px) the title takes the first line and the control wraps under it, still end-aligned. `loading.tsx` is title plus first-block skeleton and no year control.
- Update `member-surface.test.ts` so Results may use the year helper and still forbids `BookRow`. `get-league-peer-pick-history.ts` still forbids `BookRow`. Commentary runner and spec stay untouched. No `BookRow` writes. No deletes.

**Never:**
- Do not mount the year control on Picks, Rules, Admin, Invites, Settings, or the landing page. Do not change Standings or History data wiring. Do not copy a year from those pages onto Results.
- Do not implement Story 13.4. A non-superuser without current-year participation still gets `notFound()` from `loadLeagueAccess`.
- Do not restyle the theme. Do not add a route, table, email, or env var. Do not persist the year on the user. Do not turn Results into a game-slate page or a book-results page.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Default year | No `seasonYear`, or year not in this user's list | Control shows current season year; peer results for that year | No error expected |
| Earlier participation year | `seasonYear` is an earlier year with a participation row and a `Season` row | Peer results for that year, games via `resolveGamesForLeague` | No error expected |
| Test league | Test league; chosen year | Sim slate for that league and year | No error expected |
| Book-only year | Year has no `Season` row; user has a book row | Year stays listed; existing empty results copy | No error expected |
| Absent slate | Season exists; `resolveGamesForLeague` returns no games | Year stays listed; existing empty results copy | No error expected |
| Superuser | No membership | List is the current year only; current-year peer results | No error expected |
| Unaccepted returning member | No current-year participation | League still 404s | Existing access gate |

</intent-contract>

## Code Map

- `src/app/(app)/leagues/[leagueId]/results/page.tsx` — `getCurrentNflSeasonYear` (~30) and `getLeaguePeerPickHistory` (~31–36); title **League Results** (~51–53); no `searchParams`. Add year resolve, title-row control, pass resolved year into the existing reader. Keep admin/member `callerRole` and `callerMembershipId`. No `TestLeagueBanner` today; leave that.
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` — 13.2 pattern: current year (~47–50), year list/resolve (~52–63), title-row `SeasonYearSelect` with `surface="history"` (~94–110). Mirror this on Results. History skips personal reads for non-participants; Results still loads league peer history for a superuser.
- `src/app/(app)/leagues/[leagueId]/history/loading.tsx` — title + first-block skeleton, no select. Results has no `loading.tsx`; add one in this shape.
- `src/lib/league/resolve-league-season-year.ts` — reuse as-is: `getLeagueCurrentSeasonYear`, `listLeagueSeasonYears`, parse/resolve. `leagueHasSeasonYear` is not required on Results because the peer-history reader already returns empty when no `Season` exists.
- `src/components/league/SeasonYearSelect.tsx` — surface union is `"standings" | "history"` (~10); `router.push` uses that surface (~124). Add `"results"` so Results stays on Results. Keep Standings default and History behavior.
- `src/components/league/SeasonYearSelect.test.tsx` — Standings and History navigation (~65–88), History announcement (~103–128), History/Standings storage isolation (~130–162). Keep those cases; add Results navigation, announcement, and isolation from the other two surfaces.
- `src/lib/scoring/get-league-peer-pick-history.ts` — season lookup (~67–82); `resolveGamesForLeague` with `isTestLeague` (~84–88); empty when no `Season` (~82). Leave as the Results reader. Tests already cover missing season (~275–286) and test-league sim games (~469–508).
- `src/lib/nfl/resolve-games-for-league.ts` — real → `NflGame`; test → that league's `LeagueSimGame` (~102–162). Do not change.
- `src/components/results/LeagueResultsTable.tsx` — empty copy (~191–196). Leave the table.
- `src/lib/commentary/member-surface.test.ts` — Results still requires `getCurrentNflSeasonYear` and forbids `BookRow` (~53–60). Update Results to the year helper; keep the book and commentary bans.
- `src/lib/league/get-league-access.ts` — greatest-year participation gate (~103–122). Leave unchanged.
- `src/app/(app)/leagues/[leagueId]/history/page.test.tsx` — page-test pattern for default/earlier/unlisted/empty/superuser/layout/404.
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` and `history/page.tsx` — leave year wiring unchanged.

## Tasks & Acceptance

**Execution:**
- `src/components/league/SeasonYearSelect.tsx` -- add a Results surface so a year change stays on Results and uses Results live-region storage -- one control for 13.1–13.3 without copying years
- `src/components/league/SeasonYearSelect.test.tsx` -- Results pushes Results; Results year change announces; Standings and History stay silent after only Results changed -- per-page year stays on that page
- `src/app/(app)/leagues/[leagueId]/results/page.tsx` -- resolve year, load peer history for that year, render control -- Results is the surface
- `src/app/(app)/leagues/[leagueId]/results/page.test.tsx` -- default year, earlier year, book year empty state, unlisted year, empty slate, superuser, access 404, no commentary, title-row layout -- page behavior, not a source scan
- `src/app/(app)/leagues/[leagueId]/results/loading.tsx` -- title and first-block skeleton, no select -- control waits for the year list
- `src/app/(app)/leagues/[leagueId]/results/loading.test.tsx` -- loading paint has no Season control -- first paint matches UX-DR8
- `src/lib/commentary/member-surface.test.ts` -- Results no longer requires the clock helper; still forbids `BookRow` and commentary -- guardrail matches this story

**Acceptance Criteria:**
- Given Results with no `seasonYear` or an unlisted year, when the page loads, then the title is **League Results**, the Season control shows the current season year, and the list includes a participation or book year for this user and omits a year they were not in.
- Given they choose a year on Results, when the page updates, then only Results changes through `seasonYear`, Standings and My Picks stay unchanged, and a polite live region announces `Showing {year}.`
- Given a chosen year, when Results renders, then the page shows that year's league results.
- Given a test league, when Results renders for a chosen year, then the page shows that league's own slate results.
- Given a listed year with no `Season` row, or a season whose slate is absent, when Results renders, then the year stays in the control and the existing empty results state is used.
- Given Results is showing an earlier year, when the page renders, then weekly commentary is not on the page, Standings and My Picks are unchanged, and no book rows appear.
- Given the year control, when it is shown, then it sits on the title row, end-aligned, named "Season", wraps under the title below 768px, and is absent from Picks, Rules, Admin, Invites, Settings, and the landing page.
- Given Results is loading, when the page first paints, then the skeleton matches the title and first block and the year control is absent.

## Spec Change Log

## Review Triage Log

### 2026-12-20 — Review pass
- verdicts: 24 findings — high 0, medium 2, low 6, false 16, maybe-false 0
- findings:
  - `[low]` `[reject]` Test-league Results page test never exercises the sim slate — the page still passes league and year into `getLeaguePeerPickHistory`, and that reader already selects `LeagueSimGame` for a test league. Adding a Results-to-slate integration test is extra guard work.
  - `[false]` `[reject]` Commentary/book page test only checks rendered words — `member-surface.test.ts` still source-scans Results for commentary runners and `BookRow`. Year-list `bookRow.findMany` lists years; it does not render book results.
  - `[low]` `[reject]` Invalid `seasonYear` values are untested on the Results page — `parseSeasonYearSearchParam` already covers invalid values, and the page falls back through that helper.
  - `[low]` `[reject]` Year-control absence on Picks, Rules, Admin, Invites, Settings, and the landing page is untested — those pages were not changed and still have no year control.
  - `[false]` `[reject]` Superuser with a membership sees only the current year on Results — Results follows the History `isParticipant` year-list pass; a superuser is not a participant, so the list is the current year only.
  - `[medium]` `[patch]` Empty-slate Results test never asserted the reader year — grouped with the verification-gap finding that mocked peer history ignores `nflSeasonYear`.
  - `[low]` `[reject]` Results loading test does not assert title and first-block skeleton shape — `loading.tsx` already paints the title skeleton and week-block rows; the test checks busy main, skeletons, and no Season control.
  - `[false]` `[reject]` Results page test does not assert `Showing {year}.` — `SeasonYearSelect.test.tsx` rerenders the Results surface and expects `Showing 2024.`
  - `[low]` `[reject]` `member-surface.test.ts` does not require `SeasonYearSelect` on Results — Results page tests already require the Season combobox; adding a source scan is extra guard work.
  - `[low]` `[reject]` Superuser `seasonYear=2024` fallback is untested — superuser list is the current year only, and unlisted years already fall back on the Results page.
  - `[false]` `[reject]` Absent slate can still show admin pick rows — members with no revealed weeks get the existing empty copy; admin unrevealed weeks are existing Results behavior this story did not change.
  - `[false]` `[reject]` Results year listing reads `BookRow` — `listLeagueSeasonYears` must read book years to list them; Results still does not render book rows.
  - `[medium]` `[patch]` Results page tests do not observe which year’s peer results were loaded — mocked `getLeaguePeerPickHistory` now returns year-specific rows from `nflSeasonYear`, and the page asserts the rendered team or empty copy for default, earlier, book-only, unlisted, and empty-slate years.
  - `[false]` `[reject]` Page tests mock auth and readers rather than a live visit — that is this repo's page-test surface; helper tests pin the peer-history reader.
  - `[false]` `[reject]` Results tests do not call `resolveGamesForLeague` — the page passes the chosen year into `getLeaguePeerPickHistory`, which already reads games through that seam.
  - `[false]` `[reject]` Results still shows peer picks rather than a game list — the existing Results surface is `LeagueResultsTable`; the empty-state copy is that table's copy.
  - `[false]` `[reject]` Book years are listed through the year helper — FR6 lists book years in the control; Results still shows the empty results state for a year with no `Season`.
  - `[false]` `[reject]` Choosing a year on Results does not open Standings or My Picks afterward — Results navigation and select-isolation tests assert each surface's own year storage and Results URL.
  - `[false]` `[reject]` Commentary “not read” is checked as text and source — `member-surface.test.ts` still forbids commentary runners on Results.
  - `[false]` `[reject]` FR7 pages are not scanned for the year control — those pages were not changed.
  - `[false]` `[reject]` Loading is tested on the loading component rather than a Next route paint — `results/loading.tsx` is the first-paint surface.
  - `[false]` `[reject]` Returning-member access is unimplemented — Story 13.4 is a later story; missing access still 404s.
  - `[false]` `[reject]` Keyboard tests still mount the default Standings surface — the control is shared; Results navigation is covered on the Results surface.
  - `[false]` `[reject]` Sprint status still says backlog during review — sprint write-back happens after the run completes.

## Design Notes

Results stays the peer-pick table. The story's `resolveGamesForLeague` requirement is already the game seam inside `getLeaguePeerPickHistory`. A book-only year is listed because the member belonged to it, then shows the empty results state because that year has no `Season` and no slate.

`SeasonYearSelect` must take `surface="results"`. The default remains Standings.

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including year-select Results navigation, Results page, loading, and member-surface cases

**Manual checks (if no CLI):**
- Open `/leagues/[leagueId]/results`, confirm the Season select, switch to an earlier listed year, and confirm Standings and My Picks still show their own years.

## Auto Run Result

Results can open an earlier participation year or a book-only year. Current year is the league's greatest `Season.nflSeasonYear`. The Season control lives on Results with its own `seasonYear` param. Peer results load for that year through `getLeaguePeerPickHistory`, which reads games with `resolveGamesForLeague`. A year with no `Season` row or an absent slate keeps the existing empty results copy. Returning-member access is unchanged.

Files changed:
- `_bmad-output/implementation-artifacts/spec-13-3-review-an-earlier-year-on-results.md` — story spec, review log, and result
- `src/components/league/SeasonYearSelect.tsx` — Results surface navigation and live-region storage
- `src/components/league/SeasonYearSelect.test.tsx` — Results navigation, announcement, and storage isolation
- `src/app/(app)/leagues/[leagueId]/results/page.tsx` — year param, control, peer results for the chosen year
- `src/app/(app)/leagues/[leagueId]/results/page.test.tsx` — default year, earlier year, book year, empty slate, layout
- `src/app/(app)/leagues/[leagueId]/results/loading.tsx` — title and first-block skeleton, no select
- `src/app/(app)/leagues/[leagueId]/results/loading.test.tsx` — loading paint has no Season control
- `src/lib/commentary/member-surface.test.ts` — Results year helper allowed; book and commentary still forbidden

Review findings breakdown:
- Patches applied: 1 entry — year-aware Results page mock so rendered rows follow the requested `nflSeasonYear`. Patched counts by verdict: high 0, medium 1, low 0.
- Deferred: none
- Rejected: test-league page mock; commentary/book text check; invalid param page tests; other-page control scan; superuser-with-membership year list; loading skeleton shape; Results announcement on the page; member-surface select scan; superuser unlisted year; admin absent-slate weeks; year-list book read; mocked page tests; resolveGamesForLeague not called on the page; peer-pick vs game list; book years in the control; cross-page open; commentary source scan; FR7 scan; loading component paint; 13.4; shared keyboard surface; sprint backlog during review

Follow-up review recommendation: false. One medium verification patch landed in this pass.

Verification: `npm test` — 191 files, 1348 tests passed after patches. Signed-in browser click-through was not completed.

Residual risks: a test-league Results visit still depends on the existing peer-history sim-slate reader; admin Results can still show unrevealed weeks when a slate is missing; Story 13.4 still 404s unaccepted returning members.
