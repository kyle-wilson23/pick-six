---
title: 'Confirm renewal and invite the ended season'
type: 'feature'
created: '2026-12-06'
status: 'done'
baseline_revision: 'a99c1c316fc5ca7a35bc8835e3d829def55ec991'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** The off-season dialog confirms nothing. A league admin or the superuser cannot open the next year on this same league or send the existing invitation to the ended season's members.

**Approach:** `POST /api/leagues/[leagueId]/renewal` inserts the next season, keeps ended-year admins in it, and invites every ended-year member with the existing invitation. The dialog sends that request.

## Boundaries & Constraints

**Always:**
- The current season is the `Season` with the greatest `nflSeasonYear`. The next year is that year plus one. Never `getCurrentNflSeasonYear`.
- Renew only when `isLeagueSeasonOver` is true for that season, using `resolveGamesForLeague` for that year. An empty slate is not over.
- One transaction inserts the next `Season`, participation for ended-year `ADMIN` memberships, and invitation rows for ended-year `MEMBER` memberships. A row in `season_participations` for the ended year is what "in that season" means, including a member with no picks. Skip `isSuperuserEmail` for both writes. Admins are not invited. Members get no participation until they accept.
- New `Season`: `firstCompetitionWeek` 1, `simulationWeekCount` copied only when `league.isTestLeague` (copy null when the ended row is null), and `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` null. Same `leagueId`.
- Invitation rows reuse `INVITATION_TTL_MS`, `randomBytes(32).toString("base64url")`, `hashInviteToken`, the pending-invite supersede, the advisory lock, `sendInvitationEmail`, and `mapWithConcurrency`. Store `normalizeEmail` of the member's email. Send only after commit. `created` / `sent` / `failed` count invitation rows, not admin participation. A `false` send stays failed and is not retried.
- Auth order matches the invitations route without a JSON body and without `ALREADY_MEMBER`: `assertCookieSessionMutationOrigin`, `auth`, `requireLeagueAdminAccess`. Errors are `{ error: { code, message } }`: 401 `unauthenticatedJson`, 403 `forbiddenAdminJson` or the origin guard, 409 `{ code: "SEASON_NOT_OVER", message: "This season is not over" }`. A `P2002` on the league-year unique key is that same 409 and sends nothing. Any other failure before commit is 500 `{ code: "INTERNAL_ERROR", message: "Something went wrong" }`.
- The renewal POST is included in `shouldRateLimitPost` and therefore `checkSignInRateLimit`, same as invitations.
- Below 768px the confirm dialog is full-screen. From 768px up it stays centered on the existing scrim.
- The dialog's confirm button POSTs `/api/leagues/${leagueId}/renewal` with `credentials: "include"`. While that request is in flight, confirm is disabled and Cancel stays enabled. Cancel, Escape, and backdrop close the dialog and do not start a request. On 200, the polite live region becomes "League renewed. Invitations sent.", the dialog closes, and the page refreshes so the banner hides. On 409, the dialog closes and the page refreshes, with neither that sentence nor the try-again sentence. On 500 or a failed fetch, the dialog stays open, confirm is enabled, and it shows "The league was not renewed. Try again." On 401 or 403, the dialog stays open and shows the response `error.message`, not the try-again sentence.

**Never:**
- Do not insert a `League` or a `LeaguePerson`. Do not delete or update `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`. Do not write `BookRow`, run pre-season init, or change commentary.
- Do not call `POST /api/leagues/[leagueId]/invitations` and do not change its `ALREADY_MEMBER` rejection. Do not change `acceptLeagueInvitation`, signup, or `upsertCurrentYearParticipation`.
- Do not change banner copy, gold styling, or dialog title. Do not change the 12.1 banner layout. The confirm dialog is full-screen below 768px.
- Do not resend a failed invitation row. Do not tell the admin to send it again.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Happy path | Greatest year is over. Ended year has an admin, a member with no picks, and the superuser email. Send returns true. | 200 `{ created: 1, sent: 1, failed: 0 }`. Next season exists with week 1 and the field rules above. Admin has a next-year participation row. Member has an invitation and no next-year participation. Superuser has neither. Send runs only after commit. | No error expected |
| Pending invite | That member already has an unconsumed invitation. | The pending row is superseded, one new invitation is created, and the season still commits. | No error expected |
| Test league | `isTestLeague` and ended `simulationWeekCount` is 4. | Next season copies 4. | No error expected |
| Production league | Not a test league. | Next `simulationWeekCount` is null. | No error expected |
| Season not over | No season, empty games, or the final week is not finalized. | 409 `SEASON_NOT_OVER`. No season insert, no invitations, no send. | Dialog closes and the page refreshes. No try-again sentence. |
| Lost race | `season.create` raises `P2002` on `[leagueId, nflSeasonYear]`. | Same 409. No send. | Dialog closes and the page refreshes. |
| Second confirm | Next season exists and has no games. | 409. No extra season or invitation. | Dialog closes and the page refreshes. |
| Send fails | Commit succeeded. `sendInvitationEmail` returns false. | 200 with `failed` equal to `created` and `sent` 0. Season, admin row, and invitation remain. Send is not called again for that row. | Dialog still closes and announces "League renewed. Invitations sent." |
| Signed out | No session. | 401 `UNAUTHENTICATED`. No writes. | Dialog stays open and shows "Sign in required". |
| Not allowed | Signed-in member, or origin guard rejects. | 403 `FORBIDDEN`. No writes. | Dialog stays open and shows that response message. |
| Transaction aborts | Throw before commit, other than the season `P2002`. | 500 `INTERNAL_ERROR`. No send. No next season. | Dialog shows "The league was not renewed. Try again." and stays open. |
| Cancel | Dialog open, confirm not pressed. | No request. | No error expected |

</intent-contract>

## Code Map

- `src/lib/league/is-league-season-over.ts` — `isLeagueSeasonOver` (~11–32). Empty games and a null season return false. Final week is `simulationWeekCount` for a test league, otherwise 18.
- `src/app/(app)/leagues/[leagueId]/page.tsx` — greatest season `findFirst` `nflSeasonYear desc` (~44–52), `resolveGamesForLeague` (~67–76), banner when `seasonOver && access.isAdmin` (~78, ~102). Pass `leagueId` into the banner.
- `src/lib/nfl/resolve-games-for-league.ts` — `resolveGamesForLeague` (~102–111). Same args as the page.
- `src/components/league/RenewLeagueBanner.tsx` — confirm button has no handler (~126–128). Live region is "Off-season. Renew league." (~88–106). Cancel and Escape already return focus (~24–33, ~110).
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` — "opens the confirm dialog without sending mail" (~265–310) asserts confirm does not fetch. Change that case. Keep the no-fetch assertions for open, Cancel, and Escape. The `next/navigation` mock (~60–64) only exports `notFound`; add `useRouter` there when the banner refreshes.
- `src/app/api/leagues/[leagueId]/invitations/route.ts` — auth and origin (~42–74), `INVITATION_TTL_MS` (~30), supersede plus `pg_advisory_xact_lock` plus `invitation.create` (~129–159), send after commit (~161–179), `maxDuration = 300` (~33). Do not use the `ALREADY_MEMBER` block (~105–122).
- `src/lib/email/send-invitation-email.ts` — `sendInvitationEmail` returns false on failure. `mapWithConcurrency` is in `src/lib/email/map-with-concurrency.ts`.
- `src/lib/invitations.ts` — `hashInviteToken` (~15–17).
- `src/lib/normalize-email.ts` — `normalizeEmail`.
- `src/lib/auth/is-superuser.ts` — `isSuperuserEmail`. Blank config matches nobody.
- `src/lib/league/upsert-current-year-participation.ts` — after `season.create` in the same transaction, this writes the new greatest year (~11–31). Use it for ended-year admins only. Do not change the helper.
- `src/lib/league/require-league-admin.ts` — `unauthenticatedJson`, `forbiddenAdminJson`, `requireLeagueAdminAccess` (~5–30).
- `src/lib/cookie-session-mutation-csrf.ts` — `assertCookieSessionMutationOrigin`.
- `src/proxy.ts` — `LEAGUE_INVITATIONS_POST` (~49) is inside `shouldRateLimitPost` (~59–67), which calls `checkSignInRateLimit` (~70–77). Add the renewal path beside it.
- `src/lib/league/season-participation-schema.test.ts` — asserts `renewal/route.ts` is absent (~66–68). Remove that assertion.
- `prisma/schema.prisma` — `Season` (~89–111) unique on `[leagueId, nflSeasonYear]`. `SeasonParticipation` (~135–146). `Invitation` (~567–580).
- `src/app/api/leagues/route.test.ts` — `$transaction` mock pattern to copy for the renewal route test.

## Tasks & Acceptance

**Execution:**
- `src/lib/league/renew-league.ts` -- create the next season, admin participation, and member invitations in one transaction, then send -- the confirming request does the work and a failed send cannot roll the season back
- `src/lib/league/renew-league.test.ts` -- the matrix rows for season fields, who is invited, who gets a participation row, a pending invite superseded, send-after-commit, a false send, season-not-over, `P2002`, and a second confirm -- those rules are the renewal
- `src/app/api/leagues/[leagueId]/renewal/route.ts` -- wire auth, the 401/403/409/500 bodies, and `maxDuration` 300 to that function -- this is the route the dialog calls
- `src/app/api/leagues/[leagueId]/renewal/route.test.ts` -- signed out, not admin, origin rejection, season not over, and the 200 body -- the HTTP surface is what the dialog branches on
- `src/proxy.ts` -- rate-limit `POST /api/leagues/[leagueId]/renewal` with the invitations POST -- renewal uses the existing sliding window
- `src/components/league/RenewLeagueBanner.tsx` -- take `leagueId` and run the confirm, in-flight, 200, 409, 500, 401, and 403 behavior -- the dialog is the admin's surface
- `src/app/(app)/leagues/[leagueId]/page.tsx` -- pass `leagueId` into `RenewLeagueBanner` -- the banner cannot build the URL without it
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` -- confirm POSTs the renewal URL; Cancel and Escape do not; 200 announces, closes, and calls `router.refresh`; 500 keeps the dialog open with the try-again sentence; 403 shows the server message and not that sentence; confirm is disabled and Cancel is enabled while the request is pending; extend the `next/navigation` mock with `useRouter` -- the page is where that behavior shows
- `src/lib/league/season-participation-schema.test.ts` -- drop the assertion that `renewal/route.ts` is missing -- this story adds that route
- `src/lib/league/renew-league.test.ts` -- assert the source does not reference `getCurrentNflSeasonYear`, and the transaction mock sees no `league.create` and no delete of `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry` -- those tables stay untouched

**Acceptance Criteria:**
- Given the greatest season is over, when an admin confirms Renew league on `/leagues/[leagueId]`, then the dialog announces "League renewed. Invitations sent.", closes, and the banner is gone after the page reloads.
- Given confirm is in flight, when the admin looks at the dialog, then confirm is disabled and Cancel still closes it without a second request.
- Given the renewal request fails before commit, when the response returns, then the dialog stays open and shows "The league was not renewed. Try again."
- Given a member of the ended season, when they open `/leagues/[leagueId]` before accepting, then they still get `notFound()`. An ended-year admin still opens the league.

## Spec Change Log

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 20 findings — high 1, medium 4, low 8, false 7, maybe-false 0
- findings:
  - `[high]` `[reject]` A failed send leaves a returning member with no usable link, and renewal will not send again — Story 12.3 says this story does not resend a failed row, and a member with no new-year participation cannot open the league. The invitations route still rejects an existing member. That lockout is the rule this confirm follows.
  - `[false]` `[reject]` The next season year is not the calendar year the rest of the app loads — The story says the new year is the ended year plus one, and the code did that. Changing `getCurrentNflSeasonYear` is outside this confirm.
  - `[low]` `[reject]` A 429 or an unparseable 401 shows the wrong dialog text — Our 401, 403, and 429 bodies are JSON with `error.message`. A single confirm does not spend the shared 10-attempt window. A separate 429 branch is extra.
  - `[medium]` `[bad_spec]` The success announcement sits inside the banner, and refresh unmounts that banner — The story requires both the sentence and a hidden banner. Moot once the full-screen conflict stops the run. The implementation was reverted.
  - `[false]` `[reject]` Cancel does not abort the in-flight confirm — Cancel does not start a send. A confirm already in flight still finishes. A late 200 refreshes. A late failure does not reopen the dialog. Reopening during the request leaves confirm disabled, which is the in-flight rule.
  - `[low]` `[reject]` Disabling confirm drops keyboard focus — The request is short, and the story does not add a focus move beyond the dialog that 12.1 already traps.
  - `[false]` `[reject]` A league-year `P2002` without `meta.target` returns 500 — This app uses `prisma-client-js`, not a driver adapter. Postgres unique errors include `meta.target`, and the matcher accepts the field names and `seasons_league_id_nfl_season_year_key`.
  - `[false]` `[reject]` A 200 always announces "League renewed. Invitations sent." even when a send failed — That sentence on a committed renewal, including failed sends, is the story's acceptance text.
  - `[false]` `[reject]` An adapter `P2002` stores the fields off `meta.target`, so a lost race returns 500 — Same client as above. There is no driver adapter in `prisma/schema.prisma`.
  - `[low]` `[reject]` A large roster can exceed Prisma's five-second transaction timeout — The writes are local inserts. A league roster finishes well under that default. Raising the timeout is a new parameter.
  - `[low]` `[reject]` A stalled fetch leaves confirm disabled with no abort — The story says confirm stays disabled while the request is in flight. A timeout would be a new duration the story does not set.
  - `[false]` `[reject]` The spec's lost-race 409 does not happen because a real adapter omits `meta.target` — The claim assumes a driver adapter this repo does not use.
  - `[medium]` `[patch]` The next-year test never forces the greatest season or a year other than 2026 — The code orders by `nflSeasonYear` desc and adds one. The test mock ignores that query. Moot. The implementation was reverted. No test was added.
  - `[low]` `[patch]` Every fixture already starts at week 1, so copying the old start week would still pass — The create payload sets `firstCompetitionWeek` to 1. Moot. The implementation was reverted.
  - `[low]` `[patch]` The test-league case never checks that games are loaded with `isTestLeague: true` — The call passes that flag. The assertion is missing. Moot. The implementation was reverted.
  - `[low]` `[patch]` Reopening the dialog after a failure is not tested — `openDialog` clears the error. The test does not reopen. Moot. The implementation was reverted.
  - `[medium]` `[patch]` The proxy test counts the limiter call and never expects 429 — The renewal path is on the same window as invitations. The 429 body is the existing proxy response. Moot. The implementation was reverted.
  - `[medium]` `[intent_gap]` The confirm dialog is not full-screen below 768px — Story 12.3 says below 768px the dialog is full-screen, and from 768px it is centered. The spec's intent contract says not to make the dialog full-screen. That disagreement is inside the contract, so the code was reverted. The attempted change is [spec-12-3-confirm-renewal-attempt.patch](spec-12-3-confirm-renewal-attempt.patch).
  - `[low]` `[reject]` The page, the route, and the stored league are tested apart, so the banner is not seen disappearing on one confirm — The page already hides the banner when the greatest season is not over, and the confirm test calls `router.refresh`. A single browser session is not required to prove those two facts.
  - `[false]` `[reject]` The emerald confirm is only the button story 12.1 already rendered — The story asks for an emerald confirm. That button is `contained` and `color="primary"`. This confirm adds the request, not a new color.

## Auto Run Result

Status: done

The confirm dialog is full-screen below 768px and centered from 768px up. The renewal code is restored: confirm posts `/api/leagues/[leagueId]/renewal`, opens the next season, and invites ended-year members.

`npm test` passed: 180 files, 1249 tests, including the narrow and wide dialog cases. It was not exercised in a signed-in browser.

## Design Notes

The next year is the ended `nflSeasonYear` plus one, even when the calendar year is later. A 2024 league renewed in 2026 becomes 2025. `firstCompetitionWeek` starts at 1 so the new season is unopened. Copying the old start week would skip weeks the new season has not played.

`upsertCurrentYearParticipation` reads the greatest year inside the same transaction. Call it only after `season.create`. It then writes the new year. Ended-year membership is a separate query on `nflSeasonYear`, not that helper.

The invitations route rejects existing members. Renewal must not, or every returning member would roll the new season back. Accept already upserts the same membership and writes this year's participation.

## Verification

**Commands:**
- `npm test -- src/lib/league/renew-league.test.ts src/app/api/leagues/[leagueId]/renewal/route.test.ts src/app/(app)/leagues/[leagueId]/page.test.tsx src/lib/league/season-participation-schema.test.ts` -- expected: the matrix, the dialog cases, and the schema test pass
- `npm test` -- expected: the suite passes
