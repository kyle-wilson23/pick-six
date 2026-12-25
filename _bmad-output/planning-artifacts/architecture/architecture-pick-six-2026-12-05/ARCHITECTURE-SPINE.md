---
name: League renewal
type: architecture-spine
purpose: build-substrate
altitude: feature
paradigm: season ledger
scope: SPEC-league-renewal
status: final
created: 2026-12-05
updated: 2026-12-06
binds:
  - CAP-1
  - CAP-2
  - CAP-3
  - CAP-4
sources:
  - _bmad-output/specs/spec-league-renewal/SPEC.md
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/EXPERIENCE.md
  - _bmad-output/planning-artifacts/ux-designs/ux-pick-six-2026-12-05/DESIGN.md
  - _bmad-output/planning-artifacts/architecture.md
companions: []
---

# Architecture Spine — League renewal

## Design Paradigm

Season ledger. The league is the durable account. A season is a year appended to that account. Who played a year is a participation row. Identity rows are not deleted to open the next year.

League pages read the ledger through shared helpers. Only the renew command and the existing accept transaction write participation. Mail, picks, and the book stay the stores they already are.

```mermaid
flowchart TD
  pages[League pages] --> reads[Season reads]
  reads --> ledger[Season and participation]
  banner[Renew banner] --> over[Season-over function]
  renew[Renew command] --> over
  renew --> ledger
  renew --> invites[Invitation rows]
  invites --> mail[Existing invitation email]
  accept[Accept transaction] --> ledger
  accept --> identity[Membership and league person]
  ledger --> identity
  year[Year control] --> reads
  reads --> picks[Picks for a season year]
  reads --> book[Book rows for a year with no season]
  rename[Rename command] --> leagueName[League name]
```

## Invariants & Rules

### AD-1 — Season ledger [ADOPTED]

- **Binds:** CAP-1, CAP-2, CAP-3, CAP-4
- **Prevents:** a second league row, a deleted membership, or a bumped global year as the way to open the next season
- **Rule:** Renewal appends a `Season` on this league. It does not insert a `League`. It does not delete `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`.

### AD-2 — Current season is the latest year [ADOPTED]

- **Binds:** CAP-1, CAP-2, CAP-3
- **Prevents:** the banner, the roster, and standings each choosing a different year, or a renew that writes next year while pages still read the process clock
- **Rule:** A league's current season is the `Season` with the greatest `nflSeasonYear` for that league. `getCurrentNflSeasonYear` stays the process clock for NFL sync and crons only. The next season's year is the ended season's year plus one.

### AD-3 — Participation is the per-year roster [ADOPTED]

- **Binds:** CAP-2, CAP-3
- **Prevents:** a year list built from picks, a second `LeaguePerson` on return, or a membership delete that cascades the book
- **Rule:** One participation row per league membership per season year. The unique key is membership id plus `nflSeasonYear`, not `Season` id. A row means that membership was in that year, including a year with no picks. The membership foreign key cascades on delete, so an account or league delete removes these rows with the membership. Renewal does not delete a membership. Accept writes the current year for the accepting user and does not create a person when that membership already has one. The migration writes a row on the league's then-current season for every membership with role `ADMIN` or `MEMBER`, and skips the configured superuser email. Renewal does not add an ended-year row for a membership that does not already have one. It writes the new year only for role `ADMIN` memberships that already participate in the ended year. A superuser gets no row.

### AD-4 — Access follows the current season [ADOPTED]

- **Binds:** CAP-1, CAP-2
- **Prevents:** a non-accepter staying on the roster, or a renew that deletes their membership row
- **Rule:** A non-superuser opens a league only with a participation row for the current season. The current roster is those same rows. When the new season becomes current, a membership with no participation row for that year is off the roster and cannot open the new season's surfaces; that person still opens the league for the years they were in (Story 13.4). The membership row stays. Renew does not delete it. Accept adds the new year's participation on that same row. Superuser access is unchanged. A superuser is still not a participant and still cannot pick.

### AD-5 — One season-over function [ADOPTED]

- **Binds:** CAP-1, CAP-2
- **Prevents:** the banner using a date while renew checks game status, or a test league ending at week 18
- **Rule:** The final week is `simulationWeekCount` when the league is a test league and that value is set; otherwise it is 18. The season is over when that week is included in `finalizedCompetitionWeekNumbers` for `resolveGamesForLeague` of that season. An empty game list is not over. The banner and the renew guard both call this function. Production and test share it. The banner is rendered only for a league admin or the superuser, and only on `/leagues/[leagueId]`. Anyone else sees no banner. After a successful renew the banner stays hidden until this function says the new current season is over.

### AD-6 — Renew commits once, then sends [ADOPTED]

- **Binds:** CAP-2
- **Prevents:** a second send, a renew through the batch invite route, or an email failure that rolls the new season back
- **Rule:** Renew is a league-admin or superuser command. It is not `POST /api/leagues/[leagueId]/invitations`. It refuses unless the current season is over. One transaction inserts the next `Season`, writes the new year's admin participation, and creates invitation rows for every membership with role `MEMBER` that participates in the ended year, except the superuser email, including a member with no picks. It uses the existing token, TTL, template, and accept path, and it does not apply the already-a-member rejection. The unique league-year key is the race lock. After commit it sends with `sendInvitationEmail`. The renewal has succeeded and the dialog closes, even when some sends fail. The response reports sent and failed counts the same way the existing invite route does. It does not use the not-renewed error for a send failure. That error, and the open dialog, are only for a transaction that did not commit. Cancel sends nothing. While the request is in flight the confirm action is disabled and Cancel stays available. A second confirm finds the new season current and not over, and creates nothing and sends nothing. Renewal is not a payment or a subscription.

### AD-7 — Accept joins the current season [ADOPTED]

- **Binds:** CAP-2
- **Prevents:** an accept that only upserts membership, so a returning member never becomes a participant of the new year
- **Rule:** `acceptLeagueInvitation` writes the current season's participation inside its existing transaction. A superuser email still cannot accept. No second signup path and no new invitation template.

### AD-8 — Year reads are per page and per store [ADOPTED]

- **Binds:** CAP-3
- **Prevents:** three pages sharing one selected year, or an imported year read from empty picks
- **Rule:** Standings, history, and results each keep the chosen year only in that page's `seasonYear` query param. It is not stored on the user and not copied to the other pages. A missing or unlisted year is the current season year. The list is the current season year, plus earlier years this user has a participation row for, plus earlier years with a `BookRow` on this user's `LeaguePerson`. A year that has a `Season` row reads picks. Standings lists only memberships with a participation row for that year, not every membership that still exists. History lists only this user's picks. A year with no `Season` row reads `BookRow`. Standings lists persons who have a book row that year. History lists only this user's book rows, or the existing empty state. Results, for either year, reads that league and year through `resolveGamesForLeague`, so a test league stays on its sim slate, or the existing empty state when that slate is absent. Standings includes that year's biggest loser through `rankBiggestLosers` for either store. Renewal does not write `BookRow` and does not change the commentary runner. Weekly commentary is not read on these pages. The year control is not added to picks, rules, admin, invites, settings, or the landing page.

### AD-9 — New season starts unopened [ADOPTED]

- **Binds:** CAP-2
- **Prevents:** the new year inheriting a locked week, a finished sim clock, or a pre-season flag that makes it look already open
- **Rule:** The new `Season` starts `firstCompetitionWeek` at 1. A test league copies `simulationWeekCount`. `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` start null. Opening the new year for picks stays the existing pre-season init command.

### AD-10 — Rename writes the name only [ADOPTED]

- **Binds:** CAP-4
- **Prevents:** a client-only rename, or a save that changes league type or another settings field
- **Rule:** A league admin or the superuser updates `League.name` and no other league column. A member sees the name and no edit control. The server trims the name, rejects a blank name, and rejects a name another league already has. The existing unique constraint is the race lock. A rejected value stays in the field. The stored name is the name shown everywhere, including the landing title. The rename dialog does not stack on renew confirm or on permanent delete. One dialog is open at a time.

### AD-11 — Same host, same mail, one migration [ADOPTED]

- **Binds:** CAP-1, CAP-2, CAP-3, CAP-4
- **Prevents:** a cron, a queue, a new email provider, or a new env var for renewal
- **Rule:** Renewal runs in the request that confirms it. Mail goes through the existing Resend invitation send. The participation table ships by the existing Prisma migration path on Neon. Hosting stays Vercel. No new provider and no new env var.

## Consistency Conventions

| Concern | Convention |
| --- | --- |
| Naming | Participation table `season_participations`, unique on `league_membership_id` and `nfl_season_year`, columns snake_case via Prisma `@map`. Route `POST /api/leagues/[leagueId]/renewal`. Rename `PATCH /api/leagues/[leagueId]`. Query param `seasonYear`. |
| Data and formats | JSON camelCase. Errors `{ error: { code, message } }`. 400 validation, 401 signed out, 403 not admin, 409 name taken or season not over. Times stay `timestamptz`. |
| State and auth | Renew and rename resolve the session, then league-admin or superuser, and check the cookie-origin guard already used on league writes. Accept stays the existing session and email check. Season-over, the year list, and the pick-versus-book choice each live in one helper under `src/lib`. Zod parses the rename body. Tests sit next to those helpers. |
| UI | MUI `Stack` for new layout. Banner, confirm, year control, and name editor follow `DESIGN.md`. This spine does not restate tokens. One dialog is open at a time. Renew confirm and the name editor do not stack on each other or on permanent delete. |

## Stack

Installed versions. The app already runs these. This spine does not upgrade them.

| Name | Version |
| --- | --- |
| Next.js | 16.2.2 |
| React | 19.2.4 |
| MUI (`@mui/material`) | 7.3.11 |
| Prisma | 7.8.0 |
| Auth.js (`next-auth`) | 5.0.0-beta.30 |
| Zod | 4.3.6 |
| Resend | 6.17.1 |
| PostgreSQL | Neon, as already provisioned |

## Structural Seed

```mermaid
erDiagram
  League ||--o{ Season : appends
  League ||--o{ LeagueMembership : keeps
  LeagueMembership ||--o| LeaguePerson : links
  LeagueMembership ||--o{ SeasonParticipation : plays
  LeaguePerson ||--o{ BookRow : holds
  Season ||--o{ Pick : scores
  LeagueMembership ||--o{ Pick : owns
```

```text
src/lib/league/   # current season, season-over, renew, participation, rename
src/lib/          # acceptLeagueInvitation writes participation in its transaction
src/app/api/leagues/[leagueId]/renewal/   # confirm
src/app/api/leagues/[leagueId]/           # name patch
prisma/           # season_participations migration and the backfill
```

League landing reads season-over for the banner. Standings, history, and results read the year helper. Settings reads the name. No other page writes the ledger.

## Capability → Architecture Map

| Capability | Lives in | Governed by |
| --- | --- | --- |
| CAP-1 Off-season banner | League landing, season-over helper | AD-2, AD-4, AD-5 |
| CAP-2 Confirm, invite, accept | Renew command, existing invitation send, accept transaction | AD-1, AD-3, AD-6, AD-7, AD-9 |
| CAP-3 Year control | Standings, history, results, year helper | AD-2, AD-8 |
| CAP-4 Rename | Settings name patch | AD-10 |

## Deferred

- The process clock stays UTC year or `NFL_SEASON_YEAR`. Renewal does not fix the January label gap already tracked for that clock.
- A Resend failure after commit leaves that invitation row and does not reopen the season. The dialog has already closed. Resending that one row is not this feature.
- Visual tokens, copy, and layout live in `DESIGN.md` and `EXPERIENCE.md`.
- The commentary spec file is not edited here. These three pages do not read commentary, and renewal does not change how commentary is written.
- Picks for the new year stay closed until the existing pre-season init. Renewal does not call it.
