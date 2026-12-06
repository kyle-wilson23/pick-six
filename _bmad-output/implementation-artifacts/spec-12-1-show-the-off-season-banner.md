---
title: 'Show the off-season banner'
type: 'feature'
created: '2026-12-06'
status: 'done'
baseline_revision: '5ccfd5124656c7909e96ec4532ecdebaeefdb234'
review_loop_iteration: 1
followup_review_recommended: true
context: []
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** After a league's own final week is scored, a league admin or the superuser has no signal on the league page that this season is over, so renewal has nowhere to start.

**Approach:** One season-over function reads the season with the greatest `nflSeasonYear`. The landing page shows a gold banner and a confirm dialog that does not send mail. Members see neither.

## Boundaries & Constraints

**Always:**
- Current season is the `Season` with the greatest `nflSeasonYear`. Final week is `simulationWeekCount` when `isTestLeague` and that value is set; otherwise `NFL_REGULAR_SEASON_WEEK_MAX` (18). Over means that week is in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season. No games, or no `Season` row, is not over. Skip the games query when there is no season.
- Banner only on `/leagues/[leagueId]`, only when over and `access.isAdmin` (league admin or superuser). Place it under the title, under `TestLeagueBanner` when present, and before the hub and roster. Copy: **Off-season**, then "This season is over. Renew this league for the new season." Region name "Off-season". **Renew league** is gold with black `#000000` text. Dark `#FFD700` / pressed `#E5C100`; light `#B8860B` / pressed `#8B6914` (`palette.accent.gold` / `goldDark`). Fill is that gold at 10%, 1px gold outline, 16px radius, no shadow. Label and sentence use `text.primary`.
- Below `md` (768px) the sentence stacks over a full-width button. From `md` up, one row and the button is at least 200px. Targets are at least 44px. Focus stays the theme's 2px emerald outline with a 2px offset. A polite live region announces "Off-season. Renew league." when the banner is shown. While it is shown, hub shortcuts are outlined secondary. The test-league banner stays `severity="info"`. `loading.tsx` is a title skeleton and a first-block skeleton, with no banner.
- Enter on the banner button opens **renew-confirm**, title **Renew league**, focus inside, body "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." **Cancel** is text. **Cancel** and Escape close and return focus to the banner button. The dialog primary is emerald with white text. Its click does not post, create a season, send mail, close the dialog, or announce "League renewed. Invitations sent."

**Never:**
- Do not call `getCurrentNflSeasonYear` inside the season-over function or to pick its season. Do not change that helper. Leave the hub description on `resolveCurrentSeasonForLeague`.
- Do not add `POST /api/leagues/[leagueId]/renewal`, a `Season` insert, invitations, participation, or a resend. Do not show the banner to a non-admin, or on any other route. Do not add a year control or rename editor. Do not restyle the theme. Do not use `accent.goldLight` or `primary.light` here. Do not make the banner button emerald or the confirm button gold.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Production, week 18 open | Not a test league; week 18 is not a finalized competition week | `false` | No banner |
| Production, week 18 finalized | Week 18 is in that list and `firstCompetitionWeek` still includes it | `true` | No error expected |
| Short test season open | Test league, `simulationWeekCount` 4; week 4 open; week 18 finalized | `false` | Week 18 is not the final week |
| Short test season done | Test league, `simulationWeekCount` 4; week 4 finalized | `true` | No error expected |
| Legacy test league | Test league, `simulationWeekCount` null; week 18 open | `false` | Final week is 18 |
| No games | Game list is `[]` | `false` | Not over |
| No season | No `Season` row | `false` | Do not query games |
| Final week before kickoff | `firstCompetitionWeek` is after the final week, even if that week is `FINAL` | `false` | Existing competition-week filter |
| Member | Season is over; role `MEMBER`; not superuser | Title and roster render | No banner, no dialog |

</intent-contract>

## Code Map

- `src/app/(app)/leagues/[leagueId]/page.tsx` — `getCurrentNflSeasonYear` (~38) and `resolveCurrentSeasonForLeague` (~39) stay the hub description. `getLeagueAccess` (~31) already sets `isAdmin`. Render the banner after `TestLeagueBanner` (~74) and before `LeagueHubQuickActions` (~76).
- `src/lib/league/get-league-access.ts` — `isAdmin` (~63) is superuser or `ADMIN`. No second role check.
- `src/lib/league/resolve-current-season.ts` — calendar-year `findUnique` (~10–17). Banner season is `prisma.season.findFirst` with `orderBy: { nflSeasonYear: "desc" }`, selecting `firstCompetitionWeek` and `simulationWeekCount`.
- `src/lib/nfl/resolve-games-for-league.ts` — `resolveGamesForLeague` (~102–111). Pass `access.league.isTestLeague`.
- `src/lib/scoring/record-tally.ts` — `finalizedCompetitionWeekNumbers` (~17–39). Reuse it.
- `src/lib/scoring/finalize-nfl-week.ts` — `isWeekFullyFinalized` (~16–22) counts `FINAL` and `CANCELLED`.
- `src/lib/nfl/nfl-regular-season.ts` — `NFL_REGULAR_SEASON_WEEK_MAX` (~5) is the production final week.
- `src/components/league/TestLeagueBanner.tsx` — info `Alert` (~8–19). Leave it. New sibling client component, not an `Alert`.
- `src/components/league/LeagueHubQuickActions.tsx` — contained primary buttons (~59–66). Emphasis prop; default stays contained primary. The secondary emphasis is `variant="outlined"` and `color="primary"`. Do not use `color="secondary"` — this theme never sets `palette.secondary`, so MUI paints it purple.
- `src/theme/create-app-theme.ts` — `md` is 768 (~69–74). `accent.gold` / `goldDark` (~23–27, ~50–54). Focus ring (~84–86). Button `minHeight` 48 (~87–96).
- `src/app/(app)/leagues/[leagueId]/picks/loading.tsx` — copy the `Stack` + `appContentWidthSx` + `skipTargetMainSx` shell. This route has no `loading.tsx`.
- `src/lib/commentary/member-surface.test.ts` — source scan (~43). Same idea: the new module must not mention `getCurrentNflSeasonYear`.

## Tasks & Acceptance

**Execution:**
- `src/lib/league/is-league-season-over.ts` -- export pure `isLeagueSeasonOver({ season, isTestLeague, games })`; season may be `null`; do not import `getCurrentNflSeasonYear` -- banner and the later renew guard share one rule
- `src/lib/league/is-league-season-over.test.ts` -- every matrix row, and a source read that this file does not mention `getCurrentNflSeasonYear` -- a missing season and an empty slate stay closed
- `src/components/league/RenewLeagueBanner.tsx` -- client banner, live region, and confirm dialog; emerald confirm click is a no-op -- open and dismiss send nothing
- `src/components/league/LeagueHubQuickActions.tsx` -- outlined `color="primary"` only while the banner is the primary action; default stays contained primary; never `color="secondary"` -- one primary on that view, and the shortcuts stay on the emerald palette
- `src/app/(app)/leagues/[leagueId]/page.tsx` -- load the greatest-year season, resolve games only when it exists, call `isLeagueSeasonOver`, render the banner only for `isAdmin` when over -- a member still sees the title and roster
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` -- render the page with mocked auth, access, seasons, games, and roster. A member whose season is over sees the title and roster and no banner. An admin sees no banner when the greatest `nflSeasonYear` is not over, even if the calendar-year season is, and `resolveGamesForLeague` is asked for the greater year. An admin sees the banner and outlined primary hub links when that greatest year is over, and contained primary links when it is not. A missing latest season does not call `resolveGamesForLeague`. A source scan of `page.tsx` does not count -- the landing page is the surface these checks observe
- `src/app/(app)/leagues/[leagueId]/loading.tsx` -- title and first-block skeleton in the landing shell, no banner chrome -- the banner waits until season-over is known

**Acceptance Criteria:**
- Given the latest production season's week 18 is not finalized, when anyone opens `/leagues/[leagueId]`, then there is no renew banner.
- Given that final week is finalized, when a league admin or the superuser opens the page, then the banner sits under the title and under the test-league banner when present, **Renew league** is the only primary action, and a polite live region announces "Off-season. Renew league."
- Given that page, when a non-admin member opens it, then there is no banner and the title and roster still render.
- Given the banner button has focus, when the admin presses Enter, then the confirm opens, takes focus, shows the invitation sentence, and no invitation is sent.
- Given the confirm is open, when they press **Cancel** or Escape, then it closes, focus returns to the banner button, and no email is sent. When they press the emerald **Renew league**, the dialog stays open and no email is sent.
- Given the banner is shown below 768px, when the page lays out, then the sentence stacks above a full-width button. At 768px or wider, the button is at least 200px wide.
- Given the landing data is still loading, when the page first paints, then a skeleton matches the title and the first block and does not show the banner.
- Given keyboard focus is on the banner or the confirm, when it lands, then the region name is "Off-season", the outline is 2px emerald, and targets are at least 44px. The test-league banner stays the info treatment.

## Spec Change Log

### 2026-12-06 — Review pass 1

Trigger: the landing-page checks only scanned `page.tsx` as text, and the hub shortcuts used MUI `color="secondary"`. Amended the hub code-map line, the hub task, and added an executed page-test task. Known-bad states this avoids: a member or the calendar-year season can change the banner without a failing test; outlined shortcuts render purple because this theme has no `palette.secondary`.

**KEEP:**
- `isLeagueSeasonOver` stays pure. Final week is `simulationWeekCount` when that value is set on a test league, otherwise week 18. Do not switch it to `finalSimulationWeek`. Null season and an empty game list stay not over. The module still must not mention `getCurrentNflSeasonYear`.
- Banner copy, region name "Off-season", gold from `palette.accent.gold` / `goldDark`, 10% fill, 1px outline, 16px radius, no shadow, black `#000000` button text, and `text.primary` for the label and sentence.
- Dialog title **Renew league**, the invitation sentence, text **Cancel**, emerald confirm that does not close, post, or announce success. Cancel and Escape return focus to the banner button.
- Banner sits after `TestLeagueBanner` and before the hub. The hub description still uses `resolveCurrentSeasonForLeague`. The banner season is still `findFirst` ordered by `nflSeasonYear` desc. Games are still skipped when that row is missing.
- `loading.tsx` stays a title skeleton and one block, with no banner copy. The polite live region stays on the banner.

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 18 findings — high 0, medium 6, low 6, false 5, maybe-false 1
- findings:
  - `[false]` `[reject]` `simulationWeekCount` is used as the week index, so a mid-start test league stays closed after `finalSimulationWeek` — Story 12.1 says that when `simulationWeekCount` is set, that week is the one that must be finalized, and week 18 is not the final week. The function does that. `finalSimulationWeek(15, 4)` is 18, which this story excludes.
  - `[maybe-false]` `[defer]` The polite string is present on first paint, so a live region may not announce it — Moot for this pass because bad_spec re-derives the banner. If it were true it would be medium. A screen reader on the loaded page would settle it. The region stays, per KEEP.
  - `[low]` `[reject]` The layout test searches stylesheet text instead of the button — The banner `sx` already sets column vs row at `md`, full width below `md`, and `minWidth: 200`. A viewport harness is more than a correction of layout that is already in the component.
  - `[medium]` `[bad_spec]` `page.test.ts` only scans source, so a member path is not executed — Amended the tasks to require a rendered page test. A source scan still matches if `isAdmin` is inverted.
  - `[low]` `[reject]` Enter is not dispatched, and a `fetch` stub would miss a server action — The banner control is `type="button"` with `onClick` opening the dialog, so Enter activates that click. The confirm handler is empty: no form and no server action.
  - `[low]` `[reject]` The confirm is full-screen below `md` and the banner button has no `aria-expanded` — Full-screen does not send mail. `aria-expanded` is not an acceptance check, and adding it is extra.
  - `[low]` `[reject]` Members also load `resolveGamesForLeague` — That read is how the page decides the season is over. Skipping it for members would add a branch. A thrown read already fails the page for an admin.
  - `[low]` `[reject]` `loading.tsx` has no test and omits the test-league chip — The skeleton is a title bar and one block, and it has no banner copy. A chip-shaped bar is more than that check.
  - `[medium]` `[patch]` Hub shortcuts use `color="secondary"` and render purple — Moot for this pass: the hub task now says outlined `color="primary"`, because this theme has no `palette.secondary`.
  - `[medium]` `[bad_spec]` The admin gate is only a source scan — Same rendered page-test amendment. `!access.isAdmin &&` still matches the old regex.
  - `[medium]` `[bad_spec]` No test feeds the greatest `nflSeasonYear` into the predicate — The rendered page test must use two seasons and assert games are requested for the greater year.
  - `[medium]` `[bad_spec]` The page never has to pass hub `emphasis` — The rendered page test must see outlined primary links when the banner is shown and contained primary when it is not.
  - `[false]` `[reject]` The season-over tests stay green if the final week becomes `finalSimulationWeek` — Those tests lock the story's week, the count itself. They should stay green for that rule. They are not a mandate to switch formulas.
  - `[false]` `[reject]` After week 8 of a start-at-5 count-4 test league, the banner still looks for week 4 — Week 4 is the final week this story named. Week 8 is `finalSimulationWeek`, and week 18 is explicitly not the substitute.
  - `[false]` `[reject]` Stories 12.2–12.4 and the renewal post are absent — This pass is story 12.1. The empty confirm click is the boundary left for story 12.3.
  - `[medium]` `[bad_spec]` Story 12.1 is observed on the landing page, and the tests stay on the function, the isolated components, and source text — The new page-test task is that surface.
  - `[false]` `[reject]` `sprint-status.yaml` is unchanged — The tracker is written after this run finishes, not inside the implementation diff.
  - `[low]` `[reject]` The dialog is emerald and full-screen, which later stories also describe — Emerald confirm is required on this dialog. Full-screen below `md` does not send mail.

### 2026-12-06 — Review pass 2
- verdicts: 22 findings — high 2, medium 11, low 4, false 3, maybe-false 2
- findings:
  - `[medium]` `[patch]` Draft notes were left after the first triage list — Deleted that monologue. The pass-1 log above it already had the rewritten counts.
  - `[high]` `[patch]` The polite status node used MUI `width: 1` and `height: 1`, which become 100% and covered Renew league — Set width and height to `1px`, margin to `-1px`, and `pointerEvents: "none"`.
  - `[maybe-false]` `[defer]` carried The polite string is present on first paint, so a live region may not announce it — Same text is still in the first render. Not patched again. A screen reader on the loaded page would settle it.
  - `[false]` `[reject]` carried `simulationWeekCount` is the week index, so a mid-start test league stays closed after `finalSimulationWeek` — Story 12.1 still says that week is the final week, and week 18 is not. The function still does that.
  - `[medium]` `[patch]` `findFirst` was stubbed with a fixed row, so a reversed `orderBy` still passed — The page test now requires `where: { leagueId }` and `orderBy: { nflSeasonYear: "desc" }`.
  - `[medium]` `[patch]` The page fixture never rendered a superuser or a test league — Added an over-season superuser with a null membership, and a count-4 test league that shows the banner only when week 4 is final.
  - `[medium]` `[patch]` The dialog confirm color was not read, and Enter was not dispatched — The in-dialog button is now asserted contained primary and not gold. Enter stays a native button click, carried from pass 1.
  - `[medium]` `[patch]` Hover used light-mode `#8B6914` on black, which is 4.13:1 — Hover keeps the resting gold. `goldDark` applies only while the button is pressed.
  - `[low]` `[reject]` A mixed final week is not in the season-over tests — `finalizedCompetitionWeekNumbers` already drops a week that still has a scheduled game. This function calls that helper.
  - `[false]` `[reject]` Backdrop click closes the confirm — `onClose` dismisses without sending mail. Cancel and Escape still return focus to the banner button.
  - `[high]` `[patch]` The hidden status layer covers the banner and blocks clicks — Same `1px` / `pointerEvents: "none"` fix as the width finding.
  - `[maybe-false]` `[defer]` carried Polite text is already present on first paint — Same carried live-region row. Not patched again.
  - `[low]` `[patch]` An open confirm can stay open after navigating to another league — `RenewLeagueBanner` now has `key={leagueId}`.
  - `[medium]` `[patch]` The greatest-year query is not what the page test selects — Same `orderBy` assertion as the `findFirst` finding.
  - `[medium]` `[patch]` A short test season never reaches the page — The count-4 cases call `resolveGamesForLeague` with `isTestLeague: true` and show the banner only when week 4 is final.
  - `[medium]` `[patch]` Superuser access is the same bit as an ADMIN membership — The null-membership superuser fixture shows the banner.
  - `[medium]` `[patch]` The confirm button can turn gold without a failing assertion — The dialog test now rejects a gold background on that button.
  - `[low]` `[patch]` Banner order on the page is never read — The title now has to precede Off-season, and Off-season has to precede League hub. The test-league alert precedes Off-season.
  - `[low]` `[reject]` carried The 768px row is not measured — The banner `sx` still stacks below `md` and sets `minWidth: 200` from `md`. A viewport harness is still more than that correction.
  - `[medium]` `[patch]` The spec still contained the drafting monologue — Same deletion as the first monologue finding.
  - `[medium]` `[patch]` Landing checks still miss the skeleton, the viewport, Enter, light mode, the superuser, and the test-league banner — Superuser, test-league, confirm color, and order are now executed. The skeleton, viewport, and Enter stay the pass-1 rejects.
  - `[false]` `[reject]` carried Stories 12.2–12.4 and the renewal post are absent — This pass is still story 12.1. The confirm click does not renew.

## Design Notes

The hub keeps the calendar-year season. The banner uses the greatest `nflSeasonYear`, so a later appended year hides it until that year is over. Story 12.3 owns the post, in-flight disable, failure copy, and the success announcement.

## Verification

**Commands:**
- `npm test -- src/lib/league/is-league-season-over.test.ts` -- expected: matrix rows pass, and the module source does not mention `getCurrentNflSeasonYear`
- `npm test` -- expected: the suite passes

## Auto Run Result

Status: done

Story 12.1 shows an off-season banner on the league page after that league's own final week is scored. A league admin or the superuser sees it. A member does not. **Renew league** opens a confirm dialog that does not send mail.

Files changed:
- `src/lib/league/is-league-season-over.ts` — one pure season-over rule. A test league with `simulationWeekCount` ends on that week; otherwise week 18.
- `src/lib/league/is-league-season-over.test.ts` — the matrix, including an empty slate and a missing season.
- `src/components/league/RenewLeagueBanner.tsx` — gold banner, polite status text, and the confirm dialog.
- `src/components/league/LeagueHubQuickActions.tsx` — outlined emerald shortcuts while the banner is the primary action.
- `src/app/(app)/leagues/[leagueId]/page.tsx` — greatest-year season, banner only for `isAdmin`.
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` — rendered page checks for member, superuser, year, test league, order, and the dialog.
- `src/app/(app)/leagues/[leagueId]/loading.tsx` — title and first-block skeleton, no banner.
- `spec-12-1-show-the-off-season-banner.md` — this spec.

Review findings:
- Patched: the status text was `width: 1` / `height: 1` (100%) and could cover the button; hover used the pressed gold that fails 4.5:1; the page test now locks season order, the superuser, the short test season, dialog color, and banner placement; the banner remounts per league; the draft notes after pass 1 were removed. Patched counts this pass: high 2, medium 11, low 2.
- Deferred: none written. The first-paint live-region question was carried and not deferred again.
- Rejected: `simulationWeekCount` stays the final week, not `finalSimulationWeek`. A mixed final week stays in the existing week helper. Backdrop dismiss sends no mail. The 768px layout, the loading chip, and Enter-on-a-button were left as they are. Stories 12.2–12.4 are the next passes.

Follow-up review: true. The high patch made the status text 1px with `pointer-events: none`. The page test clicks the button node. It does not prove a pointer on the banner misses that text.

Verification:
- `npm test -- src/lib/league/is-league-season-over.test.ts src/app/(app)/leagues/[leagueId]/page.test.tsx` passed (18 tests).
- `npm test` passed: 172 files, 1189 tests.

Residual risk: the polite announcement was not read with a screen reader, and the banner was not clicked in a signed-in browser.
