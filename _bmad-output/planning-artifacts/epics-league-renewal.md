---
status: final
stepsCompleted: [1, 2, 3, 4]
inputDocuments:
  - _bmad-output/specs/spec-league-renewal/SPEC.md
  - _bmad-output/planning-artifacts/architecture/architecture-pick-six-2026-12-05/ARCHITECTURE-SPINE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/DESIGN.md
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/EXPERIENCE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/mockups/key-renew-banner.html
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/mockups/key-league-landing.html
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/mockups/key-renew-confirm.html
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/mockups/key-standings.html
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/mockups/key-league-settings.html
  - _bmad-output/planning-artifacts/architecture.md
  - _bmad-output/planning-artifacts/ux-design-specification.md
  - _bmad-output/planning-artifacts/prd.md
  - docs/project-context.md
workflow: create-epics-and-stories
project_name: pick-six
feature: League renewal
---

# pick-six - Epic Breakdown

## Overview

This document provides the complete epic and story breakdown for pick-six, decomposing the requirements from the PRD, UX Design if it exists, and Architecture requirements into implementable stories.

This inventory is the feature contract for league renewal only. It does not replace `_bmad-output/planning-artifacts/epics.md`, the product breakdown completed on 2026-04-04. Functional requirements come from `SPEC-league-renewal` (CAP-1 through CAP-4). The product PRD is traceability only: it deferred renewal and assumed a new league plus a hand-copied roster. This spec replaces that plan. Product architecture and the product UX specification are inherited constraints. Renewal deltas come from the 2026-12-05 UX spines and the 2026-12-06 architecture spine. Spines win on conflict with the mockups.

## Requirements Inventory

### Functional Requirements

FR1: After the current season's own final week has been scored, a league admin or the superuser sees an off-season banner on `/leagues/[leagueId]` with a Renew league action. The banner is absent until that week has been scored, for a production league and for a test league. Anyone else sees no banner.

FR2: After a successful renewal, the banner stays hidden until the next season's final week has been scored.

FR3: Renew league asks a league admin or the superuser to confirm they intend to renew this league for the new season. The existing invitation email sends only after that confirmation, and only once for that ended season. Cancel sends nothing.

FR4: Every non-admin member from the ended season is invited, including one who recorded no picks. Every league admin stays a participant with no invite and no acceptance. A superuser is not invited, does not appear as a participant, and cannot make a pick. Everyone else is absent until they accept.

FR5: Renewal keeps this same league and does not create a second league record. It reuses the existing invitation email and accept path. A new address creates an account. An address that already has an account signs in, or accepts immediately if already signed in as that email, or is told to switch accounts if signed in as someone else, then joins. A superuser email cannot accept an invitation. A person who joins with an existing account is the same person the book already uses. A person who does not return remains in the book. Imported years stay.

FR6: A signed-in user can review an earlier season they were a member of on standings, history (My Picks), and results. Each page shows a year control at the top right, aligned with the page title. It defaults to the current season year, including when this user was not a member that year, except for a returning member who has not accepted the new season (FR9), whose default is their most recent year. Every other option is an earlier year this user was a member of this league, including a year with no picks. Choosing one shows that year's data on that page. Standings includes that year's biggest loser. Weekly commentary does not appear on these pages.

FR7: The year control is absent from picks, rules, admin, invites, settings, and the league landing page.

FR8: A league admin or the superuser can change the league's name from league settings. An edit icon beside the League name value opens a modal. Saving a new unique name stores it, and that name shows everywhere it is used, including the landing title. A blank name or a name another league already has is not saved. A member sees the name and cannot edit it from settings. Rename does not edit league type or any other settings field.

FR9: A returning member who has not accepted the new season's invitation can open the league and see the years they were in on standings, history (My Picks), and results. The new season, and any later year they did not accept, is never listed or shown to them. The league landing page tells them they have not joined this season. Picks, rules, admin, invites, and settings stay closed to them, and they stay off the roster. This replaces the earlier rule that they cannot open the league at all. After they accept, they get the normal member view.

### NonFunctional Requirements

NFR1: Renewal is not a payment or a subscription.

NFR2: There is no new invitation email, no second signup path, no new email provider, no new env var, no cron, and no queue. The request that confirms renewal does the work. Mail goes through the existing Resend invitation send.

NFR3: Renew and rename are authorized on the server: resolve the session, require a league admin or the superuser, and check the cookie-origin guard already used on league writes. Errors use `{ error: { code, message } }` with 400 for validation, 401 when signed out, 403 when the caller is not allowed, and 409 when the name is taken or the season is not over.

NFR4: A Resend failure after the renewal transaction commits does not roll the new season back and does not reopen it. Resending that one invitation row is outside this feature.

NFR5: Secrets stay server-only. Renewal adds no client-exposed credential. The new renewal POST is a high-risk mutator and belongs on the existing sliding-window rate limit in `src/proxy.ts`, the same rule project context already applies to other league writes.

### Additional Requirements

- No starter template for this feature. The app already runs. Do not scaffold, and do not upgrade the stack. Installed versions the spine pins: Next.js 16.2.2, React 19.2.4, MUI 7.3.11, Prisma 7.8.0, Auth.js (`next-auth`) 5.0.0-beta.30, Zod 4.3.6, Resend 6.17.1, PostgreSQL on Neon, host Vercel. The product architecture's `create-next-app` starter is already done. The first story of this feature is not a scaffold story.
- Season ledger. The league is the durable account. Renewal appends a `Season` on this league. It does not insert a `League`. It does not delete `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`. Identity rows are not deleted to open the next year.
- A league's current season is the `Season` with the greatest `nflSeasonYear` for that league. `getCurrentNflSeasonYear` stays the process clock for NFL sync and crons only. The next season's year is the ended season's year plus one. Renewal does not fix the January label gap already tracked for that clock.
- Participation is the per-year roster. Table `season_participations`, unique on `league_membership_id` and `nfl_season_year`, not on `Season` id. Columns snake_case via Prisma `@map`. One row per membership per season year. A row means that membership was in that year, including a year with no picks. The membership foreign key cascades on delete, so an account or league delete removes these rows with the membership. Renewal does not delete a membership.
- The migration writes a participation row on the league's then-current season for every membership with role `ADMIN` or `MEMBER`, and skips the configured superuser email. Renewal does not add an ended-year row for a membership that does not already have one. It writes the new year only for role `ADMIN` memberships that already participate in the ended year. A superuser gets no row.
- A non-superuser opens a league's current-season surfaces only with a participation row for the current season. The current roster is those same rows. When the new season becomes current, a membership with no participation row for that year is off the roster. Until Story 13.4 ships, that member cannot open the league. After it, that member opens the league for the years they were in (FR9) and nothing else. The membership row stays. Accept adds the new year's participation on that same row. Superuser access is unchanged. A superuser is still not a participant and still cannot pick.
- One season-over function. The banner and the renew guard both call it. The final week is `simulationWeekCount` when the league is a test league and that value is set; otherwise it is 18. The season is over when that week is included in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season. An empty game list is not over. Production and test share this function.
- Renew is `POST /api/leagues/[leagueId]/renewal`. It is not `POST /api/leagues/[leagueId]/invitations`. It refuses unless the current season is over. One transaction inserts the next `Season`, writes the new year's admin participation, and creates invitation rows for every membership with role `MEMBER` that participates in the ended year, except the superuser email, including a member with no picks. It uses the existing token, TTL, template, and accept path, and it does not apply the already-a-member rejection. The unique league-year key is the race lock. After commit it sends with `sendInvitationEmail`. The renewal has succeeded and the dialog closes, even when some sends fail. The response reports sent and failed counts the same way the existing invite route does. It does not use the not-renewed error for a send failure. That error, and the open dialog, are only for a transaction that did not commit. A second confirm finds the new season current and not over, and creates nothing and sends nothing. While the request is in flight the confirm action is disabled and Cancel stays available.
- `acceptLeagueInvitation` writes the current season's participation inside its existing transaction. It does not create a person when that membership already has one. A superuser email still cannot accept. No second signup path and no new invitation template.
- The new `Season` starts `firstCompetitionWeek` at 1. A test league copies `simulationWeekCount`. `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` start null. Opening the new year for picks stays the existing pre-season init command. Renewal does not call it.
- Standings, history, and results each keep the chosen year only in that page's `seasonYear` query param. It is not stored on the user and not copied to the other pages. A missing or unlisted year is the current season year. The list is the current season year, plus earlier years this user has a participation row for, plus earlier years with a `BookRow` on this user's `LeaguePerson`. A year that has a `Season` row reads picks. Standings for that year lists only memberships with a participation row for that year, not every membership that still exists. History lists only this user's picks. A year with no `Season` row reads `BookRow`. Standings then lists persons who have a book row that year. History lists only this user's book rows, or the existing empty state. Results, for either year, reads that league and year through `resolveGamesForLeague`, so a test league stays on its sim slate, or the existing empty state when that slate is absent. Standings includes that year's biggest loser through `rankBiggestLosers` for either store. Renewal does not write `BookRow` and does not change the commentary runner. Weekly commentary is not read on these pages. The commentary spec file is not edited.
- Rename is `PATCH /api/leagues/[leagueId]`. A league admin or the superuser updates `League.name` and no other league column. The server trims the name, rejects a blank name, and rejects a name another league already has. The existing unique constraint is the race lock. Zod parses the body. A rejected value stays in the field. The rename dialog does not stack on renew confirm or on permanent delete. One dialog is open at a time.
- Code homes: `src/lib/league/` for current season, season-over, renew, participation, and rename; `src/lib/` so `acceptLeagueInvitation` writes participation in its transaction; `src/app/api/leagues/[leagueId]/renewal/` for confirm; `src/app/api/leagues/[leagueId]/` for the name patch; `prisma/` for the `season_participations` migration and the backfill. Tests sit next to those helpers. New layout uses MUI `Stack`. JSON is camelCase. Times stay `timestamptz`.
- League landing reads season-over for the banner. Standings, history, and results read the year helper. Settings reads the name. No other page writes the ledger. Mail, picks, and the book stay the stores they already are.
- Confirm-failure note: `EXPERIENCE.md` says a failed send leaves the dialog open with "The league was not renewed. Try again." The architecture spine (updated 2026-12-06) says that copy and the open dialog are only for a transaction that did not commit. A send failure after commit still closes the dialog and reports sent and failed counts. Stories follow the spine on this point unless Kyle says otherwise.

### UX Design Requirements

UX-DR1: Build **renew-banner** on the league landing page, under the title and under the test-league banner when that banner is present, above the roster. Fill is the active mode's gold at 10% opacity, with a 1px solid gold outline and `{rounded.lg}` (16px). Label **Off-season** in `{typography.label}`, then the sentence "This season is over. Renew this league for the new season." in `{typography.body}`. Dark mode uses `{colors.accent-gold}` (`#FFD700`), text `{colors.text-primary}` (white at 87%), button text `{colors.on-accent-gold}` (`#000000`), pressed `{colors.accent-gold-dark}` (`#E5C100`). Light mode uses `{colors.accent-gold-light-mode}` (`#B8860B`), sentence and label `{colors.text-primary-light-mode}` (`#1A1A1A`), button text `{colors.on-accent-gold-light-mode}` (`#000000`), pressed `{colors.accent-gold-dark-light-mode}` (`#8B6914`). The **Renew league** button is that same gold, not `{colors.primary}`. The accessible name of the region is "Off-season". Gold is never the only signal. The test-league banner stays `{colors.info}` and stays distinct. The banner adds no shadow.

UX-DR2: Use the renewal copy as written. **Renew league**. Banner label **Off-season**. Banner sentence "This season is over. Renew this league for the new season." Confirm body "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once." Dismiss is **Cancel**. Blank name: "Enter a league name." Taken name: "Another league already has this name." Transaction failure: "The league was not renewed. Try again." The on-screen role is **league admin**. "Commissioner" is not a second label. Do not write "Start next season!" or "Let's run it back."

UX-DR3: Build **renew-confirm** as one dialog on `{colors.background-elevated}` (`#2A2A2A`), `{rounded.lg}`, title **Renew league**, body the confirm sentence. Primary **Renew league** stays `{colors.primary}` (`#2ECC71`) with `{colors.primary-contrast}` (`#FFFFFF`). **Cancel** is a text button. Do not put an emerald button on the gold banner, and do not turn this confirm button gold. The dialog traps focus. Escape and **Cancel** close it and return focus to the banner's **Renew league**. While the request is in flight the primary action is disabled and **Cancel** stays available until the request succeeds. A transaction that did not commit leaves the dialog open with "The league was not renewed. Try again." A completed renewal does not send a second time. The dialog does not stack on the name editor or on permanent delete. Scrim is the existing modal scrim, black at 50%. Below 768px the dialog is full-screen. From 768px up it is centered.

UX-DR4: Below 768px the banner stacks the sentence above a full-width gold **Renew league** button. From 768px up the banner is one row when it fits: sentence, then the button at least 200px wide. While the banner is on the landing page, that button is the one primary action on that view. Hub shortcuts stay secondary. Enter activates the button when it has focus. Phone and desktop carry the same actions. There is no native app and no offline mode.

UX-DR5: Build **year-control** on Standings, History (My Picks), and Results only. It is a select on the title row, end-aligned with the page title (`{typography.title}`, 28px, weight 700). Fill `{colors.background-paper}` (`#1E1E1E`), 1px `{colors.background-overlay}` (`#333333`) border, `{rounded.lg}`, height `{spacing.control-height}` (48px). The visible value is the season year. The accessible name is "Season". Below 768px the title takes the first line and the control wraps under it, still end-aligned. It opens with Enter, Space, or a tap. Arrow keys move through years. Escape closes the list without changing the year. The page title on History is **My Picks**.

UX-DR6: Build **league-name-editor** on league settings. An icon button beside the **League name** value, 44px target, accessible name "Edit league name". A league admin or the superuser can open it. A member sees the name and no edit icon. The dialog uses the same surface as **renew-confirm**. The field label sits above the input. The current name is in the field when it opens. Save is the emerald primary button. Inline error text uses `{colors.error}` (`#EF5350`). Escape closes without saving and returns focus to the icon. Enter in the field saves when the name is non-empty and unique. A rejected value stays in the field. The landing title is unchanged until a save succeeds. The dialog does not stack on renew confirm or on permanent delete. Other settings fields, including league type, stay as they are. Permanent delete stays the existing high-friction control.

UX-DR7: Meet WCAG 2.1 Level A for the renewal surfaces. Renewal text this feature sets clears 4.5:1, including black on both gold button fills and the banner sentence in the active mode's text color. The confirm and the rename save keep the existing emerald button and its white label. That pair does not clear 4.5:1. Do not recolor it. Focus is a 2px `{colors.primary}` outline with a 2px offset. Focus moves into **renew-confirm** and **league-name-editor** when they open, and back to the control that opened them when they close. Full keyboard access on the banner, both dialogs, and the year control. Touch targets are at least 44px. A polite live region announces "Off-season. Renew league." when the banner appears, "League renewed. Invitations sent." when confirm succeeds, and "Showing {year}." when the year changes.

UX-DR8: Cold load of the league landing, Standings, History, Results, and Settings shows a skeleton in the shape of the title and the first block. The banner and the year control appear only once their data is known.

UX-DR9: Empty and unavailable years use the pages that already exist. A membership year with no picks still appears in the control, and History uses its existing empty state. A year with no results uses the existing empty results state. A year with no standings data uses the existing empty standings state. A year this user was not a member of is not an option. Choosing a year replaces data on that page only. The other two pages keep their own selection for the visit. Weekly commentary stays off all three pages.

UX-DR10: Do not restyle the product. Inherit the MUI theme and the UX specification for every control not listed in `DESIGN.md`. Inter only, weights 400, 500, 600, and 700. The 4px spacing grid, `{spacing.margin-mobile}` (16px) page padding, and `{spacing.content-max}` (960px) centered content stay. `{rounded.lg}` is the radius on the banner, buttons, inputs, dialogs, and the year control. Do not invent a brand color, and do not use `{colors.accent-gold-light}` or `{colors.primary-light}` for renewal. Numbers use tabular figures. Renewal uses `{typography.title}` for the page title, `{typography.body}` for banner and dialog sentences, `{typography.label}` for **League name** and **Off-season**, and `{typography.button}` for **Renew league**.

UX-DR11: Light mode changes only **renew-banner** and its button. Permanent dark mode stays the product default. Pull-to-refresh and swipe-between-tabs stay enhancements and are not the path to renew, to change year, or to rename. Below 768px the league tabs sit on the bottom bar, with Rules, Admin, Invites, and Settings in the More menu. From 768px up the tabs are on top. Email remains the way a member comes back: the existing invitation and its existing deep link.

### FR Coverage Map

FR1: Epic 12 — Off-season banner for a league admin or the superuser
FR2: Epic 12 — Banner stays hidden until the next season's final week is scored
FR3: Epic 12 — Confirm once; Cancel sends nothing
FR4: Epic 12 — Who is invited, who stays, and who is absent
FR5: Epic 12 — Same league, existing invite path, book preserved
FR6: Epic 13 — Year review on standings, history, and results
FR7: Epic 13 — No year control on the other pages
FR8: Epic 14 — Rename from settings
FR9: Epic 13 — A returning member who has not accepted reviews past years only

## Epic List

### Epic 12: Renew this league for the new season
A league admin or the superuser sees the off-season banner after that season's final week is scored, confirms once, and the existing invitation goes to every non-admin member from the ended season. League admins stay. The superuser is not invited. Everyone else is absent until they accept, on the same league, as the same person in the book. The new season starts unopened.
**FRs covered:** FR1, FR2, FR3, FR4, FR5
**NFRs covered:** NFR1, NFR2, NFR3, NFR4, NFR5

### Epic 13: Review an earlier season
On standings, history, and results, a signed-in user can open a year they belonged to this league, including a year with no picks and a year that exists only in the book. That page shows that year, standings includes that year's biggest loser, and weekly commentary stays off. The other pages keep their own year. Picks, rules, admin, invites, settings, and the landing page get no year control.
**FRs covered:** FR6, FR7, FR9

### Epic 14: Rename the league
A league admin or the superuser changes the league name from the edit icon on settings. The new name shows everywhere, including the landing title. A blank or taken name is not saved. A member sees the name and no edit control.
**FRs covered:** FR8

## Epic 12: Renew this league for the new season

A league admin or the superuser sees the off-season banner after that season's final week is scored, confirms once, and the existing invitation goes to every non-admin member from the ended season. League admins stay. The superuser is not invited. Everyone else is absent until they accept, on the same league, as the same person in the book. The new season starts unopened.

### Story 12.1: Show the off-season banner

As a league admin,
I want to see that this season is over from the league page,
So that I know it is the off-season and I can start a renewal without creating another league.

**FRs covered:** FR1, FR2
**UX-DRs covered:** UX-DR1, UX-DR2, UX-DR4, UX-DR7, UX-DR8, UX-DR10, UX-DR11

**Acceptance Criteria:**

**Given** a league's current season is the `Season` with the greatest `nflSeasonYear` for that league
**When** the banner decides whether the season is over
**Then** it calls one season-over function
**And** it does not use `getCurrentNflSeasonYear`

**Given** a production league
**When** week 18 of that current season is not in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season
**Then** `/leagues/[leagueId]` shows no renew banner for anyone

**Given** a test league with `simulationWeekCount` set
**When** that week is not finalized
**Then** there is no renew banner
**And** week 18 is not the final week

**Given** `resolveGamesForLeague` returns no games
**When** the landing page renders
**Then** the season is not over and there is no renew banner

**Given** that season's own final week is scored
**When** a league admin or the superuser opens `/leagues/[leagueId]`
**Then** the banner sits under the title, and under the test-league banner when that banner is present
**And** it reads **Off-season**, then "This season is over. Renew this league for the new season."
**And** **Renew league** is a gold button, not emerald
**And** dark mode uses `#FFD700` with black button text, and light mode uses `#B8860B` with black button text and `#1A1A1A` for the sentence
**And** a polite live region announces "Off-season. Renew league."

**Given** that same off-season page
**When** a member who is not a league admin or the superuser opens it
**Then** there is no renew banner
**And** the title and roster still render

**Given** the banner is on the page
**When** the viewport is below 768px
**Then** the sentence stacks above a full-width **Renew league** button
**And** that button is the one primary action on the landing page

**Given** the viewport is 768px or wider
**When** the banner fits on one row
**Then** the button is at least 200px wide

**Given** **Renew league** has focus
**When** the admin presses Enter
**Then** **renew-confirm** opens, takes focus, and shows "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once."
**And** no invitation is sent

**Given** the confirm is open
**When** they press **Cancel** or Escape
**Then** it closes, focus returns to **Renew league**, and no email is sent

**Given** the landing data is still loading
**When** the page first paints
**Then** a skeleton matches the title and the first block
**And** the banner appears only once the season-over result is known

**Given** the banner, its button, and the confirm
**When** a keyboard or screen-reader user reaches them
**Then** the banner region is named "Off-season", focus is a 2px emerald outline, and touch targets are at least 44px
**And** the gold is paired with the words **Off-season** and **Renew league**
**And** the test-league banner stays the existing info treatment

### Story 12.2: Record who is in this season

As a member of this season,
I want the league to keep opening for the people in this year,
So that a per-year roster does not lock us out or delete the book.

**FRs covered:** FR4, FR5

**Acceptance Criteria:**

**Given** this story's migration
**When** it runs
**Then** it creates `season_participations`, unique on `league_membership_id` and `nfl_season_year`
**And** it writes one row on the league's then-current season for every membership with role `ADMIN` or `MEMBER`
**And** it writes no row for the configured superuser email

**Given** an admin or member who received that row
**When** they open the league
**Then** they still can
**And** the current roster is those participation rows

**Given** the superuser
**When** they open the league
**Then** access is unchanged
**And** they have no participation row, are not on the roster, and cannot pick

**Given** a membership with no participation row for the current season
**When** that person opens the league
**Then** they cannot
**And** the membership row remains

**Given** this story is finished
**When** the stored league is checked
**Then** no `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry` was deleted
**And** deleting a membership still removes its participation rows by foreign key
**And** there is no renew route yet

### Story 12.3: Confirm renewal and invite the ended season

As a league admin,
I want to confirm renewal once and have the existing invitation go to every non-admin member from the ended season,
So that the next year of this league opens and I can keep running it while the others are away.

**FRs covered:** FR2, FR3, FR4, FR5
**NFRs covered:** NFR1, NFR2, NFR3, NFR4, NFR5
**UX-DRs covered:** UX-DR2, UX-DR3, UX-DR7

**Acceptance Criteria:**

**Given** the current season is not over
**When** a league admin or the superuser confirms renewal
**Then** the response is 409
**And** no season, participation row, or invitation is created
**And** no email is sent

**Given** the caller is signed out, or is not a league admin or the superuser
**When** they post to `POST /api/leagues/[leagueId]/renewal`
**Then** the response is 401 or 403
**And** the route is not `POST /api/leagues/[leagueId]/invitations`
**And** the existing cookie-origin guard and the sliding-window rate limit apply

**Given** the season is over and they press **Renew league** on the confirm
**When** the request is in flight
**Then** the primary button is disabled and **Cancel** stays available
**And** the confirm button is emerald, not gold
**And** below 768px the dialog is full-screen, and from 768px up it is centered on the existing scrim

**Given** the transaction commits
**When** renewal finishes
**Then** this same league has one new `Season` whose year is the ended year plus one
**And** no second `League` is inserted
**And** `firstCompetitionWeek` is 1, a test league copies `simulationWeekCount`, and `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` are null
**And** renewal does not call pre-season init
**And** the new year's participation is written only for role `ADMIN` memberships that already participate in the ended year
**And** invitation rows are created for every role `MEMBER` who participates in the ended year, including a member with no picks, except the superuser email
**And** those rows use the existing token, TTL, and template, and skip the already-a-member rejection

**Given** the transaction committed and one or more sends fail
**When** the response returns
**Then** the dialog closes and a polite live region announces "League renewed. Invitations sent."
**And** the body reports `created`, `sent`, and `failed` the same way the existing invite route does
**And** the new season stays
**And** the response is not the not-renewed error
**And** this story does not resend a failed row

**Given** the transaction does not commit
**When** the confirm fails
**Then** the dialog stays open with "The league was not renewed. Try again."
**And** the current season is still the ended one
**And** they can confirm again

**Given** a renewal already committed for that ended season
**When** they confirm again
**Then** nothing is created and nothing is sent
**And** the landing page shows no renew banner, because the new current season is not over

**Given** they press **Cancel**
**When** the dialog closes
**Then** no email is sent and the banner remains

**Given** renewal succeeded
**When** a league admin opens the league
**Then** they are still a participant and can administer it
**And** a member with no participation row for the new year cannot open it
**And** that membership row remains
**And** no book row, pick, or league person was deleted
**And** nothing was charged

### Story 12.4: Accept the invitation into the new season

As a player from the ended season,
I want to join the new season from the invitation I already know,
So that I come back as the same person, and I am absent until I do.

**FRs covered:** FR4, FR5
**NFRs covered:** NFR2

**Acceptance Criteria:**

**Given** a renewal invitation for an email that already has an account
**When** that person is signed in as that email and accepts
**Then** `acceptLeagueInvitation` writes this current season's participation inside its existing transaction
**And** they land in this same league as the same league person the book already uses
**And** no second person is created for that membership

**Given** that person is signed out
**When** they follow the existing invitation
**Then** they sign in on the existing path and then join

**Given** they are signed in as someone else
**When** they open the invitation
**Then** they are told to switch accounts, and they join after they do

**Given** the invitation is for an address with no account
**When** they accept
**Then** the existing signup creates the account and they join
**And** there is no second signup path and no new invitation template

**Given** the invitation email is the configured superuser
**When** they try to accept
**Then** acceptance is refused
**And** they gain no participation row and cannot pick

**Given** a non-admin member from the ended season has not accepted
**When** the new season is current
**Then** they are not on the roster and cannot open the league
**And** their membership and their book rows remain

_Revised 2026-12-13: "cannot open the league" holds for the new season only. Story 13.4 lets this member open the league for the years they were in. Stories 12.2 and 12.4 stay as built until 13.4 ships._

## Epic 13: Review an earlier season

On standings, history, and results, a signed-in user can open a year they belonged to this league, including a year with no picks and a year that exists only in the book. That page shows that year, standings includes that year's biggest loser, and weekly commentary stays off. The other pages keep their own year. Picks, rules, admin, invites, settings, and the landing page get no year control. A returning member who has not accepted the new season's invitation opens the league the same way, for the years they were in, and never sees a year they did not accept.

### Story 13.1: Review an earlier year on standings

As a league member,
I want to open an earlier year on standings,
So that I can see that season's results, including that year's biggest loser.

**FRs covered:** FR6, FR7
**UX-DRs covered:** UX-DR5, UX-DR7, UX-DR8, UX-DR9, UX-DR10

**Acceptance Criteria:**

**Given** Standings, History, or Results
**When** the page loads with no `seasonYear` query param, or with a year that is not in this user's list
**Then** the year control shows the current season year
**And** the current season year is an option even when this user has no participation row for it, except for a returning member who has not accepted the new season (see Story 13.4), whose default is their most recent year and whose list never includes the current season year

**Given** this user has a participation row for an earlier year, or a `BookRow` for an earlier year on their `LeaguePerson`
**When** they open the control
**Then** that year is listed, including a year with no picks
**And** a year with neither a participation row nor a book row for this user is not listed
**And** the list is not stored on the user

**Given** they choose a year on Standings
**When** the page updates
**Then** only Standings changes, through that page's `seasonYear` query param
**And** History and Results keep their own year
**And** a polite live region announces "Showing {year}."

**Given** the chosen year has a `Season` row
**When** Standings renders
**Then** it reads that year's picks
**And** it lists only memberships with a participation row for that year

**Given** the chosen year has no `Season` row
**When** Standings renders
**Then** it reads `BookRow` for that year
**And** it lists persons who have a book row that year

**Given** either store
**When** Standings renders
**Then** that year's biggest loser comes from `rankBiggestLosers`
**And** weekly commentary is not read
**And** this story does not write a `BookRow` and does not change the commentary runner

**Given** the year has no standings data
**When** the page renders
**Then** the year stays in the control
**And** the page uses its existing empty standings state

**Given** the year control
**When** it is shown
**Then** it sits on the title row, end-aligned, with accessible name "Season"
**And** below 768px it wraps under the title, still end-aligned
**And** Enter, Space, or a tap opens it, arrow keys move through years, and Escape closes it without changing the year
**And** it is absent from Picks, Rules, Admin, Invites, Settings, and the league landing page

**Given** Standings is still loading
**When** the page first paints
**Then** a skeleton matches the title and the first block
**And** the year control appears only once the year list is known

### Story 13.2: Review an earlier year on My Picks

As a league member,
I want to open an earlier year on My Picks,
So that I can see the picks I made that year, or the empty state when I made none.

**FRs covered:** FR6
**UX-DRs covered:** UX-DR5, UX-DR9

**Acceptance Criteria:**

**Given** History
**When** the page renders
**Then** the title is **My Picks**
**And** it uses the same year control as Standings, on that page's own `seasonYear` query param

**Given** the chosen year has a `Season` row
**When** My Picks renders
**Then** it lists only this user's picks for that year

**Given** the chosen year has no `Season` row
**When** My Picks renders
**Then** it lists only this user's book rows for that year

**Given** the year is one this user belonged to and they recorded no picks
**When** the page renders
**Then** the year stays in the control
**And** the page uses its existing empty history state

**Given** a year is chosen on My Picks
**When** Standings or Results is opened
**Then** those pages keep whatever year each one already had
**And** weekly commentary is not on My Picks

### Story 13.3: Review an earlier year on results

As a league member,
I want to open an earlier year on results,
So that I can see that year's games, including a test league's own slate.

**FRs covered:** FR6
**UX-DRs covered:** UX-DR5, UX-DR9

**Acceptance Criteria:**

**Given** Results
**When** a year is chosen
**Then** the page reads that league and year through `resolveGamesForLeague`
**And** a test league stays on its sim slate
**And** the year is kept on this page's `seasonYear` query param only

**Given** that slate is absent
**When** Results renders
**Then** the year stays in the control
**And** the page uses its existing empty results state

**Given** Results is showing an earlier year
**When** the page renders
**Then** weekly commentary is not read
**And** Standings and My Picks are unchanged

### Story 13.4: Let a returning member who has not accepted review past years

As a returning player who has not accepted the new season's invitation yet,
I want to open the league from my lists and see the years I was in,
So that I keep my past results, picks, and standings, and I am not shown a season I did not join.

**FRs covered:** FR4, FR5, FR9
**UX-DRs covered:** UX-DR5, UX-DR8, UX-DR9

Build after 13.1, 13.2, and 13.3. It reuses their year control. It replaces the rule in Stories 12.2 and 12.4 that this member cannot open the league.

**Acceptance Criteria:**

**Given** a renewed league whose new season is current, and a member who is not the superuser, has no participation row for that season, and has a participation row, or a `BookRow` on their `LeaguePerson`, for an earlier year
**When** they open the league from Home, My Leagues, or a direct link
**Then** the league opens instead of returning `notFound()`
**And** the league is in Home, My Leagues, and `GET /api/leagues/joined`
**And** their membership and their book rows remain

**Given** that member is in the league
**When** they open Standings, My Picks, or Results with no `seasonYear` query param, or with the new season's year, or with any year they were not in
**Then** the page shows their most recent year from the list in Story 13.1
**And** the year control never lists the new season's year, or any later year they did not accept
**And** each page keeps its own year, as in Story 13.1

**Given** that member opens a year they were in
**When** the page renders
**Then** they see that year's standings, their own picks, and that year's results, as Stories 13.1 through 13.3 define them
**And** weekly commentary is not read

**Given** that member opens the league landing page
**When** the page renders
**Then** it shows the league title and a note that they have not joined this season and can use their invitation email to join
**And** it links to Standings, My Picks, and Results
**And** it shows no roster, no renew banner, and no admin or hub shortcut for a hidden page

**Given** that member
**When** they try Picks, Rules, Admin, Invites, or Settings, by link or by API
**Then** Picks, Rules, Admin, Invites, and Settings return `notFound()`
**And** the picks and any other write API still refuse them with the existing not-a-participant response
**And** the league tabs and the More menu list only Standings, My Picks, and Results, plus the landing page

**Given** that member's Home or My Leagues card
**When** it renders
**Then** it does not show the new season as one they are in, and shows no pick or deadline status for it

**Given** that member accepts the invitation
**When** they open the league again
**Then** they get the normal member view, the new season is in the year list and is the default, and Story 13.1 applies unchanged

**Given** a membership with no participation row for any year and no `BookRow` on its person
**When** that person opens the league
**Then** they still cannot, and the league is not in their lists

**Given** the superuser, a league admin, or a member who accepted
**When** they open the league
**Then** their access is unchanged

**Given** this story is finished
**When** the stored data is checked
**Then** no `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry` was deleted
**And** no participation row was written for them
**And** no new route, table, email, or env var was added

## Epic 14: Rename the league

A league admin or the superuser changes the league name from the edit icon on settings. The new name shows everywhere, including the landing title. A blank or taken name is not saved. A member sees the name and no edit control.

### Story 14.1: Change the league name

As a league admin,
I want to change this league's name from settings,
So that the league shows the name I saved, and a blank or taken name is refused.

**FRs covered:** FR8
**NFRs covered:** NFR3
**UX-DRs covered:** UX-DR2, UX-DR6, UX-DR7, UX-DR8

**Acceptance Criteria:**

**Given** a league admin or the superuser opens Settings
**When** the page shows **League name**
**Then** an edit icon sits beside the value, with accessible name "Edit league name" and a target of at least 44px
**And** the other settings fields, including league type, are unchanged
**And** permanent delete stays the existing control

**Given** a member opens Settings
**When** the page shows **League name**
**Then** the name is visible and there is no edit icon

**Given** the admin activates "Edit league name"
**When** the dialog opens
**Then** it is the only dialog open, and it does not stack on renew confirm or on permanent delete
**And** the current name is in the field
**And** focus moves into the dialog
**And** Save is the existing emerald button and is not recolored

**Given** they press Escape
**When** the dialog closes
**Then** nothing is saved and focus returns to the edit icon

**Given** they enter a new unique name and save, including with Enter from the field
**When** `PATCH /api/leagues/[leagueId]` commits
**Then** the server trims the name and updates `League.name` only
**And** Zod parsed the body
**And** the dialog closes
**And** the landing title, and every other place the name is used, shows the stored name

**Given** the name is blank, or blank after trimming
**When** they save
**Then** the response is 400
**And** the field keeps what they typed
**And** the inline error is "Enter a league name."
**And** the landing title is unchanged

**Given** another league already has that name
**When** they save
**Then** the response is 409
**And** the field keeps what they typed
**And** the inline error is "Another league already has this name."
**And** the existing unique constraint is what rejects a race

**Given** the trimmed name is this league's current name
**When** they save
**Then** it does not fail as taken by this same league

**Given** the caller is signed out, or is not a league admin or the superuser
**When** they patch the name
**Then** the response is 401 or 403
**And** the existing cookie-origin guard applies
**And** errors use `{ error: { code, message } }`

**Given** Settings is still loading
**When** the page first paints
**Then** a skeleton matches the title and the first block
