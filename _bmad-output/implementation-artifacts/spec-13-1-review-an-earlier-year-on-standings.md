---
title: 'Review an earlier year on standings'
type: 'feature'
created: '2026-12-20'
status: 'done'
baseline_revision: 'a71c622d2abb17cbf278db59d61d06143b5bd707'
review_loop_iteration: 0
followup_review_recommended: true
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Standings always shows the NFL clock year, lists every player membership, and cannot open an earlier participation year or a book-only year. Members cannot review that season, including its biggest loser.

**Approach:** Resolve the league's current year as the greatest `Season.nflSeasonYear`. Build one year-list helper and one Season select. Mount that select on Standings only. A year with a `Season` row reads picks for memberships with a participation row. A year with no `Season` row reads `BookRow`. Biggest loser still comes from `rankBiggestLosers`. Weekly commentary stays off.

## Boundaries & Constraints

**Always:**
- Current season year is the league's greatest `Season.nflSeasonYear`. Do not call `getCurrentNflSeasonYear` on Standings or in the year helpers. Do not change that clock helper.
- Year list, newest first: the current season year, plus earlier years with a `SeasonParticipation` for this membership, plus earlier years with a `BookRow` on this user's `LeaguePerson`. Current year is listed even with no participation row. A year with no picks is listed. A year with neither participation nor a book row is omitted. Superuser with no membership sees only the current year. The list is not stored on the user.
- Missing, invalid, or unlisted `seasonYear` resolves to the current season year. The chosen year lives only in Standings' `seasonYear` query param. History and Results keep their own pages and do not receive this param.
- Season year: `getLeagueStandings` reads that year's picks and lists only player memberships with a participation row for that year. Book year: aggregate `BookRow` into `StandingsEntry` for persons who have a book row that year; `missedWeeks` is 0. Sort and rank stay the existing points, wins, name rules. `rankBiggestLosers` runs on either store. Empty data keeps the year in the control and uses `StandingsTable`'s existing empty copy.
- Year control: client select, accessible name "Season", visible value the year, title-row end-aligned `Stack`. Paper fill, 1px overlay border, 16px radius, 48px height. Below `md` (768px) the title takes the first line and the control wraps under it, still end-aligned. Enter, Space, or tap opens; arrows move; Escape closes without changing the year. Polite live region announces `Showing {year}.` when the year changes. `loading.tsx` is title plus first-block skeleton and no year control. Control appears only after the year list is known.
- Book display name: linked membership uses `userDisplayName`; otherwise `LeaguePerson.displayName`, or `Player` when blank. Row id is the membership id when linked, else the person id. `currentMembershipId` highlight stays membership-based.
- Update `member-surface.test.ts` so Standings may use the year helper and a book reader. History and Results still require `getCurrentNflSeasonYear` and still forbid book reads. Commentary runner and spec stay untouched. No `BookRow` writes. No deletes.

**Never:**
- Do not mount the year control on History, Results, Picks, Rules, Admin, Invites, Settings, or the landing page. Do not change History or Results data wiring in this story.
- Do not implement Story 13.4. A non-superuser without current-year participation still gets `notFound()` from `loadLeagueAccess`.
- Do not restyle the theme. Do not add a route, table, email, or env var. Do not persist the year on the user or copy it across tabs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Default year | No `seasonYear`, or year not in this user's list | Control shows current season year; standings for that year | No error expected |
| Earlier participation year | `seasonYear` is an earlier year with a participation row | That year's pick standings and biggest loser | No error expected |
| Book-only year | Year has no `Season` row; user has a book row | Persons with a book row that year; biggest loser from those rows | No error expected |
| Membership year, no picks | Participation exists; no scored picks | Year stays listed; existing empty or zero-result standings | No error expected |
| Superuser | No membership | List is the current year only | No error expected |
| Unaccepted returning member | No current-year participation | League still 404s | Existing access gate |

</intent-contract>

## Code Map

- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` — today `getCurrentNflSeasonYear` (~31) and `getLeagueStandings` (~32); title (~48–50); biggest loser only when `standings.length > 0` (~56–67). Add `searchParams`, year resolve, title-row control. Keep `TestLeagueBanner`.
- `src/app/(app)/leagues/[leagueId]/standings/loading.tsx` — title + table skeleton (~43–62). Keep year control off this paint.
- `src/lib/scoring/get-league-standings.ts` — lists all `leaguePlayerMembershipWhere` memberships (~45–61). Filter to participation for `opts.nflSeasonYear`. Keep sort/rank (~92–105). Tests in `get-league-standings.test.ts` must mock participation.
- `src/lib/scoring/rank-biggest-losers.ts` — reuse on book `StandingsEntry[]`.
- `src/lib/league/get-league-access.ts` — greatest-year participation gate (~103–122). Leave unchanged.
- `src/lib/league/list-league-roster.ts` — greatest-year + participation query (~35–54). Pattern for current year and season-year roster.
- `src/lib/league/player-membership-where.ts` — keep excluding the superuser from player lists.
- `src/lib/picks/week-query-param.ts` — parser shape for `seasonYear`. Unlisted year falls back; do not `notFound()`.
- `src/lib/commentary/week-view.ts` — book name rule (~135–142): membership name, else person `displayName`. Do not import commentary into Standings.
- `src/lib/commentary/member-surface.test.ts` — Standings must contain `getCurrentNflSeasonYear` and must not mention `BookRow` (~32–58). Update Standings only.
- `src/components/standings/StandingsTable.tsx` — empty copy (~79–84); highlight by `membershipId` (~149). Leave the table.
- `src/components/league/RenewLeagueBanner.tsx` — polite live-region clip (~155–171).
- `src/app/(app)/leagues/[leagueId]/picks/page.tsx` — `searchParams` Promise (~27–45).
- `src/theme/create-app-theme.ts` — `md` 768 (~69–74); paper/overlay; control height 48.
- `src/app/(app)/leagues/[leagueId]/history/page.tsx` and `results/page.tsx` — leave on `getCurrentNflSeasonYear`.
- `prisma/schema.prisma` — `SeasonParticipation` (~136–146), `LeaguePerson` (~402–417), `BookRow` (~420–436).

## Tasks & Acceptance

**Execution:**
- `src/lib/league/resolve-league-season-year.ts` -- export greatest-year lookup, year-list builder, `seasonYear` parse/resolve; newest first; no `getCurrentNflSeasonYear` -- one helper for 13.1–13.3
- `src/lib/league/resolve-league-season-year.test.ts` -- matrix rows for list membership, defaulting, superuser, book years, participation years -- list rules stay pure and tested
- `src/lib/scoring/get-league-standings.ts` -- restrict memberships to participation for that year -- season-year standings match that year's roster
- `src/lib/scoring/get-league-standings.test.ts` -- participation filter plus existing rank cases -- a membership without that year's row is absent
- `src/lib/scoring/get-book-year-standings.ts` -- aggregate book rows to `StandingsEntry`; same sort/rank; `missedWeeks` 0 -- book years use the same table
- `src/lib/scoring/get-book-year-standings.test.ts` -- persons with rows, name fallback, empty year -- book standings stay deterministic
- `src/components/league/SeasonYearSelect.tsx` -- client select, live region, query-param navigation -- shared control; 13.1 mounts it on Standings
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` -- resolve year, load season or book standings, render control and biggest loser -- Standings is the surface
- `src/app/(app)/leagues/[leagueId]/standings/page.test.tsx` -- default year, earlier year, book year, unlisted year, empty year, no commentary -- page behavior, not a source scan
- `src/lib/commentary/member-surface.test.ts` -- Standings no longer requires the clock helper; History and Results still do -- guardrail matches this story
- `src/app/(app)/leagues/[leagueId]/standings/loading.tsx` -- keep title and first-block skeleton, no select -- control waits for the year list

**Acceptance Criteria:**
- Given Standings with no `seasonYear` or an unlisted year, when the page loads, then the Season control shows the current season year, including when this user has no participation row for that year.
- Given a participation or book year for this user, when they open the control, then that year is listed, including a year with no picks, and a year they were not in is absent.
- Given the Season control has focus, when the user presses Enter, Space, or taps, then the list opens; arrow keys move through years; Escape closes it without changing the year.
- Given they choose a year on Standings, when the page updates, then only Standings changes through `seasonYear`, History and Results stay unchanged, and a polite live region announces `Showing {year}.`
- Given a chosen year with a `Season` row, when Standings renders, then it reads that year's picks and lists only memberships with a participation row for that year.
- Given a chosen year with no `Season` row, when Standings renders, then it reads `BookRow` and lists persons who have a book row that year.
- Given either store, when Standings renders, then biggest loser comes from `rankBiggestLosers`, weekly commentary is not read, and no `BookRow` is written.
- Given a year with no standings data, when the page renders, then the year stays in the control and the existing empty standings state is used.
- Given the year control, when it is shown, then it sits on the title row, end-aligned, named "Season", wraps under the title below 768px, and is absent from Picks, Rules, Admin, Invites, Settings, and the landing page.
- Given Standings is loading, when the page first paints, then the skeleton matches the title and first block and the year control is absent.

## Spec Change Log

## Review Triage Log

### 2026-12-20 — Review pass
- verdicts: 27 findings — high 0, medium 10, low 5, false 12, maybe-false 0
- findings:
  - `[false]` `[reject]` Review diff truncated mid-hunk — the staged diff continues through the rest of `get-league-standings.ts` and `member-surface.test.ts`.
  - `[low]` `[patch]` `leagueHasSeasonYear` had no helper tests — added true/false cases in `resolve-league-season-year.test.ts`.
  - `[medium]` `[patch]` Choosing a Season year never asserted Standings navigation — `SeasonYearSelect.test.tsx` now chooses 2024 and expects `push` to `/leagues/lg-1/standings?seasonYear=2024`. Hardcoding the Standings URL is correct for this story.
  - `[medium]` `[patch]` Live-region year tracking used a module-level Map written during render — replaced with client-only `sessionStorage` plus `useSyncExternalStore`.
  - `[false]` `[reject]` Book years loaded only through a linked `LeaguePerson` — this user's person is the membership link; an unlinked person is not this user.
  - `[false]` `[reject]` A listed year with a `Season` row and a book row but no participation reads picks — the spec says a `Season` row reads picks and lists participation memberships.
  - `[false]` `[reject]` Standings 404s when the league has no `Season` row — current year is the greatest `Season.nflSeasonYear`; members already 404 without a current season. Superuser 404 is consistent with having no current year.
  - `[false]` `[reject]` Book standings include every person with a book row — Story 13.1 lists persons who have a book row that year.
  - `[low]` `[reject]` History and Results are not scanned for `SeasonYearSelect` — those pages were not changed and still have no year control; adding a scan is extra guard work users will not meet in this story.
  - `[false]` `[reject]` Acceptance list omits History and Results from excluded pages — those pages stay unchanged in 13.1; 13.2 and 13.3 mount the control there. Fixing the spec is out of bounds.
  - `[low]` `[reject]` Page tests skip invalid `seasonYear` strings — `parseSeasonYearSearchParam` already covers invalid values, and the page falls back through that helper.
  - `[low]` `[reject]` Arrow-key test does not assert the active option moved — MUI Select keyboard behavior is the platform control; everyday use is covered by open/Escape and year listing.
  - `[false]` `[reject]` Unlisted `seasonYear` is not rewritten in the URL — the spec requires resolving to the current year, not rewriting the query string.
  - `[false]` `[reject]` Empty years reuse Week 1 empty copy — the spec requires the existing empty standings state.
  - `[low]` `[reject]` Book and pick standings duplicate the rank loop — extracting a shared helper is extra surface; both copies currently use the same points/wins/name rules.
  - `[false]` `[reject]` Year parse clamps to 2000–2100 — invalid years fall back as specified; book import already refuses years outside that range.
  - `[false]` `[reject]` Spec manual check is narrow — verification for this run is `npm test`; editing the spec is rejected.
  - `[medium]` `[patch]` Module Map can leak announcements across SSR requests or hydrate with the wrong text — same Map defect; sessionStorage tracking applied.
  - `[false]` `[reject]` Listed participation or book year outside 2000–2100 falls back — reachable book years are already inside that range.
  - `[false]` `[reject]` Tuesday digest standings now follow participation — that is the spec's season-year roster rule, and digest tests mock `getLeagueStandings`.
  - `[medium]` `[patch]` Live region could announce a year change the viewer did not make — same Map defect; sessionStorage tracking applied.
  - `[medium]` `[patch]` Standings current year was not distinguished from the NFL clock in page tests — added a fixture whose max season year is 2025.
  - `[medium]` `[patch]` Choosing a Season year never asserted navigation — same navigation-test gap; select test now asserts `push`.
  - `[medium]` `[patch]` Book-year standings tests did not pin the league/year query — `get-book-year-standings.test.ts` now asserts `findMany` `where`.
  - `[medium]` `[patch]` Year-list loader tests did not pin membership-scoped queries — helper tests now assert both `findMany` `where` clauses.
  - `[medium]` `[patch]` Current year with no participation row was not observed on Standings — helper and page tests now list 2026 when participation is only 2024.
  - `[medium]` `[patch]` Standings 404 when the league has no Season row was untested — page test now expects `NEXT_NOT_FOUND` for `seasonYears: []`.

## Auto Run Result

Standings can open an earlier participation year or a book-only year. Current year is the league's greatest `Season.nflSeasonYear`. The Season control lives on Standings only. Pick standings list that year's participation roster. Book years aggregate `BookRow`. Biggest loser still uses `rankBiggestLosers`. History and Results stay on the NFL clock. Returning-member access is unchanged.

Files changed:
- `_bmad-output/implementation-artifacts/spec-13-1-review-an-earlier-year-on-standings.md` — story spec, review log, and result
- `src/lib/league/resolve-league-season-year.ts` — current year, year list, and `seasonYear` resolve
- `src/lib/league/resolve-league-season-year.test.ts` — year-list, parse, query, and missing-season cases
- `src/lib/scoring/get-league-standings.ts` — participation filter for the requested year
- `src/lib/scoring/get-league-standings.test.ts` — participation omission
- `src/lib/scoring/get-book-year-standings.ts` — book-year standings aggregation
- `src/lib/scoring/get-book-year-standings.test.ts` — aggregation, names, rank, query scope
- `src/components/league/SeasonYearSelect.tsx` — Season select, navigation, live region
- `src/components/league/SeasonYearSelect.test.tsx` — keyboard, navigation, announcement
- `src/app/(app)/leagues/[leagueId]/standings/page.tsx` — year param, control, pick or book standings
- `src/app/(app)/leagues/[leagueId]/standings/page.test.tsx` — default year, earlier year, book year, empty year, 404s
- `src/lib/commentary/member-surface.test.ts` — Standings year helper and book reader allowed

Review findings breakdown:
- Patches applied: 8 entries — live-region Map; Season navigation test; clock-year page fixture; book query pin; year-list query pin; current year without participation; missing Season 404; `leagueHasSeasonYear` helper tests. Patched counts by verdict: high 0, medium 7, low 1.
- Deferred: none
- Rejected: truncated diff; unlinked book years; Season-plus-book overlap; no-Season 404 behavior; book roster includes all persons; History/Results scan; AC page list; invalid param page tests; arrow-key active option; URL rewrite; empty copy; duplicated rank helper; 2000–2100 clamp; spec manual check; out-of-range listed years; digest participation filter; History/Results omitted from AC list

Follow-up review recommendation: true. Several medium verification gaps and the live-region rewrite landed in this pass. Unverified risk: the sessionStorage announcement after a real Standings navigation in a signed-in browser, including wrap below 768px.

Verification: `npm test` — 186 files, 1307 tests passed after patches. Signed-in browser click-through was not completed.

Residual risks: `getLeagueStandings` participation filter also affects the Tuesday digest; a league with no `Season` row 404s Standings; book-year empty copy still says Week 1.

## Design Notes

Season vs book is decided by whether a `Season` row exists for that league and year, not by whether picks exist. A live year with zero picks stays on the pick path and the empty table.

`StandingsEntry.membershipId` remains the row key. Book-only persons use `LeaguePerson.id` there so keys stay unique.

## Verification

**Commands:**
- `npm test` -- expected: all tests pass, including the new year-list, standings, book-year, page, and member-surface cases

**Manual checks (if no CLI):**
- Open `/leagues/[leagueId]/standings`, confirm the Season select, switch to an earlier listed year, and confirm History still shows the current year.
