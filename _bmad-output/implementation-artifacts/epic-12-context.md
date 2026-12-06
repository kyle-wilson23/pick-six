# Epic 12 Context: Renew this league for the new season

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

After a league's own final week is scored, a league admin or the superuser confirms once and the existing invitation goes to every non-admin member of the ended season. Admins stay on this same league. The superuser is not invited. Everyone else is absent until they accept, as the same person in the book. The new season starts unopened. This is not a second league, a payment, or a subscription.

## Stories

- Story 12.1: Show the off-season banner
- Story 12.2: Record who is in this season
- Story 12.3: Confirm renewal and invite the ended season
- Story 12.4: Accept the invitation into the new season

## Requirements & Constraints

Banner only on `/leagues/[leagueId]`, only for a league admin or the superuser, only after that league's current season is over. Members see none. After renewal it stays hidden until the new season's final week is scored.

One function decides "over" for the banner and the renew guard. Final week is `simulationWeekCount` for a test league when set; otherwise 18. Over means that week is in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season. An empty game list is not over. Do not use `getCurrentNflSeasonYear`, and do not fix its January label gap.

Current season is the `Season` with the greatest `nflSeasonYear`. Next year is that year plus one. Append a `Season`. Do not insert a `League` or delete `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`. Imported years stay.

Invite every ended-year `MEMBER`, including one with no picks, except the configured superuser email. New-year participation is only for `ADMIN` memberships already in the ended year, with no invite. The superuser gets no row, is not on the roster, cannot pick, and cannot accept. Everyone else cannot open the league until they accept. Membership and book rows remain.

Reuse the existing token, TTL, template, Resend send, and accept path, including signup, sign-in, immediate accept when already that email, and switch-accounts. Skip the already-a-member rejection. The person who joins is the same league person. No second signup, provider, env var, cron, or queue. The confirming request does the work. Accept adds this season's participation in that transaction and does not create a second person.

Auth: session, then league admin or superuser, plus the cookie-origin guard on league writes. `POST /api/leagues/[leagueId]/renewal` (not the invitations route) uses the existing sliding-window rate limit. Errors are `{ error: { code, message } }`: 401 signed out, 403 not allowed, 409 season not over.

One transaction inserts the next `Season`, admin participation, and member invitation rows. The unique league-year key is the race lock. Send after commit. A failed send keeps the season, closes the dialog, and returns `created`, `sent`, and `failed` like the invite route. Do not resend that row. "The league was not renewed. Try again." with the dialog left open is only for a transaction that did not commit. Cancel sends nothing. A second confirm finds the new season not over and does nothing. In flight, disable confirm and leave Cancel available.

New `Season`: `firstCompetitionWeek` 1, copy `simulationWeekCount` on a test league, null `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek`. Do not run pre-season init, write `BookRow`, or change commentary. New layout uses MUI `Stack`.

## Technical Decisions

`season_participations` is one row per membership per year, unique on `league_membership_id` and `nfl_season_year` (not `Season` id), snake_case via Prisma `@map`. A row means that membership was in that year, including with no picks. Membership delete cascades these rows. Backfill the then-current season for every `ADMIN` or `MEMBER` and skip the superuser. Do not invent an ended-year row for a membership that lacks one. Current-season rows are the roster. Superuser access is unchanged.

Homes: `src/lib/league/` for current season, season-over, renew, and participation; the existing accept transaction for the returning row; `src/app/api/leagues/[leagueId]/renewal/` for confirm; `prisma/` for the migration and backfill. Only the landing page reads season-over, and no other page writes the ledger.

## UX & Interaction Patterns

**renew-banner** sits under the title, and under the test-league banner when present, above the roster. Copy: **Off-season**, then "This season is over. Renew this league for the new season." Accessible name "Off-season". Gold at 10% fill, 1px gold outline, 16px radius, no shadow. The banner button is that gold, not emerald: dark `#FFD700` / pressed `#E5C100`, light `#B8860B` / pressed `#8B6914`, black button text. Sentence is white at 87% in the dark and `#1A1A1A` in the light. Light mode changes only this banner and button. No lighter gold, no new brand color, and gold is never the only signal. The test-league banner stays info. Below 768px the sentence stacks over a full-width button; from 768px, one row with the button at least 200px. It is the landing page's only primary action.

**renew-confirm**: title **Renew league**, body "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." Emerald confirm with white text; text **Cancel**. Trap focus; Escape and Cancel return to the banner button. Full-screen below 768px; centered on the 50% black scrim from 768px. Do not stack on the name editor or permanent delete. The role label is **league admin**, never "Commissioner", "Start next season!", or "Let's run it back."

WCAG 2.1 A. Black on both golds clears 4.5:1. Focus is a 2px emerald outline with a 2px offset. Targets are at least 44px. Announce "Off-season. Renew league." when the banner appears and "League renewed. Invitations sent." on success.

## Cross-Story Dependencies

Banner and renew share the season-over function. Participation exists before access follows the current season and before renew writes next year's admin rows. Accept writes the member row renew skips. A committed renewal hides the banner.

Year review reads the participation, season, and book rows left here. Do not add a year control in this epic.
