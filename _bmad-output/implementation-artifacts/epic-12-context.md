# Epic 12 Context: Renew this league for the new season

<!-- Generated from planning artifacts. Regenerate with compile-epic-context if planning docs change. -->

## Goal

After a league's current season has its final week scored, a league admin or the superuser can renew the same league for the next season with one confirmation. The existing invitation email goes to every non-admin member from the ended season. League admins stay participants automatically, the superuser is never invited, and everyone else is absent until they accept. The league, the book, and each returning person's identity are preserved, and the new season starts unopened. Renewal is not a payment or subscription.

## Stories

- Story 12.1: Show the off-season banner
- Story 12.2: Record who is in this season
- Story 12.3: Confirm renewal and invite the ended season
- Story 12.4: Accept the invitation into the new season

## Requirements & Constraints

- The banner appears only to a league admin or the superuser, only after the current season's own final week is scored (production and test leagues alike), and stays hidden after renewal until the next season's final week is scored.
- Confirmation is required. Invitations send only after confirm, only once per ended season. Cancel sends nothing.
- Invite every non-admin member who participated in the ended season, including one with no picks. League admins need no invite or acceptance. The superuser is not invited, not a participant, cannot pick, and cannot accept an invitation.
- Renewal keeps the same league (no second league record) and never deletes league, membership, person, pick, book row, or audit data. A returning person is the same person the book already uses. A person who does not return stays in the book.
- Reuse the existing invitation email, token, TTL, template, and accept path. No new email, signup path, provider, env var, cron, or queue. The confirming request does the work.
- Accept paths: existing account signs in; already signed in as that email accepts immediately; signed in as someone else is told to switch accounts; new address creates an account.
- Server authorization: resolve session, require league admin or superuser, apply the cookie-origin guard. Errors use `{ error: { code, message } }`: 400 validation, 401 signed out, 403 not allowed, 409 season not over.
- The renewal POST is a high-risk mutator and must be on the sliding-window rate limit in `src/proxy.ts`.
- A Resend failure after commit does not roll back or reopen the season. Resending a failed row is out of scope.

## Technical Decisions

- The league is the durable account. Renewal appends a `Season` and never inserts a `League`. The current season is the `Season` with the greatest `nflSeasonYear` for that league. The next year is the ended year plus one. Do not use `getCurrentNflSeasonYear` for this (it stays the process clock for NFL sync and crons).
- New table `season_participations` (snake_case via `@map`), unique on `league_membership_id` and `nfl_season_year`. One row means that membership was in that year, even with no picks. The membership FK cascades on delete. The migration backfills a row on each league's then-current season for every `ADMIN` or `MEMBER` membership, skipping the configured superuser email.
- Roster and access: a non-superuser opens a league only with a participation row for the current season. A membership without one keeps its row but cannot open the league. Superuser access is unchanged.
- One shared season-over function, used by both the banner and the renew guard. The final week is `simulationWeekCount` for a test league with that value set, otherwise 18. Over means that week is in `finalizedCompetitionWeekNumbers` from `resolveGamesForLeague` for that season. An empty game list is not over.
- Renew is `POST /api/leagues/[leagueId]/renewal` (not the invitations route). It refuses unless the season is over. One transaction inserts the next `Season`, writes the new year's participation for `ADMIN` memberships already in the ended year, and creates invitation rows for `MEMBER` memberships in the ended year (excluding the superuser), skipping the already-a-member rejection. The unique league-year key is the race lock. After commit, send with `sendInvitationEmail`. The response reports `created`, `sent`, and `failed` like the existing invite route. A second confirm creates and sends nothing.
- The new `Season` starts with `firstCompetitionWeek` 1. A test league copies `simulationWeekCount`. `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` start null. Renewal does not call pre-season init.
- `acceptLeagueInvitation` writes the current season's participation inside its existing transaction and does not create a second person for a membership that already has one.
- Failure copy split: "The league was not renewed. Try again." and the open dialog apply only to a transaction that did not commit. A post-commit send failure closes the dialog and reports counts.
- Code homes: `src/lib/league/` (current season, season-over, renew, participation), `src/app/api/leagues/[leagueId]/renewal/`, `prisma/` (migration and backfill), accept logic in `src/lib/`. Tests sit next to helpers. Use MUI `Stack` for new layout. JSON is camelCase. Stack: Next.js 16, React 19, MUI 7, Prisma 7, Auth.js v5 beta, Zod 4, Resend. Do not upgrade it.

## UX & Interaction Patterns

- **Banner** on `/leagues/[leagueId]`: under the title and under the test-league banner, above the roster. Label **Off-season**, sentence "This season is over. Renew this league for the new season." Region accessible name is "Off-season". Gold fill at 10% with 1px gold outline, `rounded.lg`, no shadow. Dark mode gold `#FFD700` (pressed `#E5C100`). Light mode gold `#B8860B` (pressed `#8B6914`), with `#1A1A1A` text. Button text is black in both modes. The **Renew league** button is gold, not emerald. The test-league banner stays info-colored.
- Below 768px the sentence stacks above a full-width button. From 768px up it is one row with a button at least 200px wide. This button is the landing page's one primary action.
- **Confirm dialog**: title **Renew league**, body "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." The primary button is emerald (not gold) and **Cancel** is a text button. The primary button is disabled while in flight, and Cancel stays available. It is full-screen below 768px and centered from 768px up. It traps focus. Escape or Cancel returns focus to the banner button. It never stacks on another dialog.
- Accessibility: WCAG 2.1 A, 2px emerald focus outline with 2px offset, 44px minimum touch targets, and gold always paired with words. A polite live region announces "Off-season. Renew league." when the banner appears and "League renewed. Invitations sent." on success.
- Cold load shows a skeleton of the title and first block. The banner appears only once the season-over result is known.
- Copy: use "league admin", not "Commissioner". Do not use "Start next season!" or "Let's run it back."

## Cross-Story Dependencies

- 12.1 and 12.3 share the single season-over function (build it once, in 12.1 or earlier).
- 12.2's `season_participations` table and roster gating are prerequisites for 12.3 (writes the new year's rows) and 12.4 (accept writes participation).
- 12.3 produces the invitations that 12.4 accepts.
- Epic 13 (year review) later reads participation rows, and Epic 14 (rename) shares the settings and dialog conventions. Neither is needed here.
