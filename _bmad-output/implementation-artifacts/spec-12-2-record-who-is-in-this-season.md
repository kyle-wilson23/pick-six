---
title: 'Record who is in this season'
type: 'feature'
created: '2026-12-06'
status: 'done'
baseline_revision: '8aa57ddac87caf897471dcb9301827144546b7d5'
review_loop_iteration: 0
followup_review_recommended: true
context: []
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** A membership lasts for the life of the league. Nothing records who is in this season, so a per-year roster would lock current people out or delete the book.

**Approach:** Add `season_participations`, one row per membership per year. Backfill only the league's current season, and open the league and the Roster from those rows. The superuser stays off that list.

## Boundaries & Constraints

**Always:**
- `SeasonParticipation` maps to `season_participations`. Unique on `leagueMembershipId` and `nflSeasonYear`, not on `Season` id. `leagueMembershipId` references `LeagueMembership` with `onDelete: Cascade`. `id` is `cuid`. `createdAt` is `Timestamptz`. Snake_case columns via `@map`. A row means that membership is in that year, including with no picks.
- The current season is the `Season` with the greatest `nflSeasonYear` for that league. No `Season` row means there is no current year, and no participation row is invented.
- The backfill, league create, invite accept, and invite signup write at most that one year. They do not write an ended or imported year.
- The backfill writes one row for every `ADMIN` or `MEMBER` on that year, and none for the normalized `SUPERUSER_EMAIL`. Unset or blank means nobody is excluded. The address is not committed in SQL. `npm run db:migrate` and `npm run db:migrate:deploy` (`scripts/prisma-env.cjs`, which already loads env) perform that write after a successful migrate. A second run does not duplicate rows.
- A non-superuser opens `/leagues/[leagueId]` only with a participation row for that current year. Otherwise `getLeagueAccess` is null, and the layout and the page call `notFound()`. The membership row stays.
- Superuser flags stay as they are: `isAdmin` true, `isParticipant` false, `membership` null when they never joined. No participation row. Not on the Roster. Picks stay preview because `isParticipant` is false.
- The Roster is `listLeagueRoster`: participation rows for the current year, superuser email still excluded, same name-then-email sort. Admin note recipients use that same list.
- League create writes the admin row in that transaction for the season year just inserted, unless the creator is the superuser. Accept and signup write the member row in the existing transaction for the greatest year. A repeated accept upserts and does not throw on the unique key. A superuser accept stays `INVITE_BAD`.
- A membership delete removes participation rows by that foreign key. This story does not add a delete-member action.

**Never:**
- Do not add `POST /api/leagues/[leagueId]/renewal` or any renew route.
- Do not delete or update `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`.
- Do not insert a `League` or a `LeaguePerson`.
- Do not change `getCurrentNflSeasonYear`, `resolveCurrentSeasonForLeague`, the hub sentence, `isLeagueSeasonOver`, or the off-season banner.
- Do not point standings, peer picks, submission status, export, or email recipient queries at participation. They stay on `leaguePlayerMembershipWhere`.
- Do not unique the ledger on `Season` id.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Current year only | Seasons 2024 and 2025; one `ADMIN` and one `MEMBER` | One row each for 2025 | No error expected |
| Greatest year is not the calendar year | Only season 2024; calendar year 2026 | One row for 2024 | No error expected |
| Superuser membership | `ADMIN` row whose email is `SUPERUSER_EMAIL` | No participation row; access flags unchanged | No error expected |
| Superuser unset | `SUPERUSER_EMAIL` blank | Every `ADMIN` and `MEMBER` on the current year gets a row | No error expected |
| No season | Membership and zero seasons | No row; a non-superuser gets `notFound()` | Membership remains |
| Member with a row | Participation for the greatest year | The league page renders and that name is under Roster | No error expected |
| Member without a row | Membership remains; no current-year row | `notFound()` | Membership remains |
| Second backfill | Rows already present | Same rows | Unique key holds |
| Create league | New admin who is not the superuser | Season plus a participation row in that transaction | Superuser creator gets the season and no participation row |
| Accept | Usable invite; not the superuser | Membership upsert plus the current-year row | Superuser stays `INVITE_BAD` |

</intent-contract>

## Code Map

- `prisma/schema.prisma` — `LeagueMembership` (~114–132) is one row per user per league, unique on `[userId, leagueId]`. `Season` (~89–112) is unique on `[leagueId, nflSeasonYear]`. Add `SeasonParticipation` and the membership relation. No membership-delete call exists; `Pick` and `LeaguePerson` already cascade from membership.
- `prisma/migrations/20261115180000_add_league_person_and_commentary_run/migration.sql` — `CREATE TABLE` shape to copy: `cuid` text id, `TIMESTAMPTZ`, unique index, `ON DELETE CASCADE`.
- `scripts/prisma-env.cjs` — loads `.env` and `.env.local`, then spawns `prisma` (~21–28). Docs require `npm run db:migrate` and `db:migrate:deploy`, not bare `npx prisma migrate`. Run the backfill only after a successful `migrate`.
- `src/lib/auth/is-superuser.ts` — `configuredSuperuserEmail` (~6–14) and `isSuperuserEmail` (~17–26). Normalized, trim, blank means nobody.
- `src/lib/league/get-league-access.ts` — `resolveLeagueAccess` (~47–71) stays the flag function. `loadLeagueAccess` (~73–124) is where a missing current-year row becomes null for a non-superuser. `getLeagueAccess` (~132) is the cached loader.
- `src/app/(app)/leagues/[leagueId]/layout.tsx` — `getLeagueAccess` then `notFound()` (~20–22). This is the shell for every league route.
- `src/app/(app)/leagues/[leagueId]/page.tsx` — calendar hub year stays `getCurrentNflSeasonYear` (~41–43). Greatest year is already `findFirst` `orderBy: { nflSeasonYear: "desc" }` (~44–52) for the banner only. Roster block (~110–141) renders `listLeagueRoster`. `notFound()` (~34–36).
- `src/lib/league/list-league-roster.ts` — `listLeagueRoster` (~34–49) loads every player membership. Filter to the current year. Keep `compareLeagueRosterMembers` (~20–32).
- `src/lib/league/player-membership-where.ts` — superuser email exclusion (~9–18). Standings and the other player queries keep this. Do not add a year here.
- `src/app/(app)/leagues/[leagueId]/admin/page.tsx` — note recipients are `listLeagueRoster` (~70, ~83–88). They follow the roster filter.
- `src/app/(app)/leagues/[leagueId]/picks/page.tsx` — preview when `!access.isParticipant` (~147). Leave that gate.
- `src/app/api/leagues/route.ts` — create transaction (~124–147): league, season for `getCurrentNflSeasonYear()`, `ADMIN` membership. Write participation there.
- `src/lib/accept-league-invitation.ts` — transaction (~35–76). Superuser throws `INVITE_BAD` (~48–50). Membership upsert (~52–63) writes no year today.
- `src/app/api/signup/invite/route.ts` — same upsert (~84–96) after the superuser reject (~65–67).
- `src/lib/commentary/book-row-schema.test.ts` — read schema and migration text. Same style for this table.
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` — mocks `getLeagueAccess` and `listLeagueRoster`. The new open and roster cases must execute the real loaders against mocked Prisma.

## Tasks & Acceptance

**Execution:**
- `prisma/schema.prisma` -- add `SeasonParticipation` and the membership relation -- the ledger is one row per membership per year
- `prisma/migrations/` -- add one migration whose folder name ends in `_season_participations` and whose `migration.sql` creates `season_participations`, the unique key, and the cascade foreign key; do not insert a literal email and do not write other tables -- Prisma migrate creates the table
- `src/lib/league/backfill-season-participations.ts` -- idempotent write of current-year `ADMIN` and `MEMBER` rows, skipping `configuredSuperuserEmail` -- the migrate scripts can exclude an address that must not live in SQL
- `scripts/prisma-env.cjs` -- after a successful `migrate`, run that backfill with the loaded env -- `db:migrate` and `db:migrate:deploy` are how this repo runs a migration
- `src/lib/league/backfill-season-participations.test.ts` -- every matrix row for the backfill -- a second run and a blank superuser stay safe
- `src/lib/league/season-participation-schema.test.ts` -- schema and SQL: unique pair, `@map`, cascade, no delete of the forbidden tables, no committed email -- the migration file is the surface for the table
- `src/lib/league/get-league-access.ts` -- `loadLeagueAccess` returns null when a non-superuser has no current-year row; superuser flags unchanged -- the layout already treats null as `notFound()`
- `src/lib/league/get-league-access.test.ts` -- member with a row, member without a row, superuser with a membership and no row -- open and refuse stay on this loader
- `src/lib/league/list-league-roster.ts` -- current-year participation only, superuser email still excluded -- the Roster and the admin note list share one query
- `src/lib/league/list-league-roster.test.ts` -- a membership without a current-year row is absent; a row for an older year is absent; sort stays -- the roster is those rows
- `src/app/api/leagues/route.ts` -- write the creator's current-year row in the create transaction unless they are the superuser -- a new league still opens
- `src/lib/accept-league-invitation.ts` -- upsert the current-year row in the existing transaction -- an in-season accept is not locked out
- `src/app/api/signup/invite/route.ts` -- same write in that transaction -- signup joins this year
- `src/app/(app)/leagues/[leagueId]/page.test.tsx` -- render the page through the real access and roster loaders: a member with a row sees the title and their name under Roster; a member without a row throws `NEXT_NOT_FOUND`; a superuser with no row sees the title and is not under Roster -- the league page is the surface these checks observe
- `src/lib/league/season-participation-schema.test.ts` -- assert no file at `src/app/api/leagues/[leagueId]/renewal/route.ts` -- this story does not renew

**Acceptance Criteria:**
- Given this story's migration has run, when an admin or member who received the current-season row opens `/leagues/[leagueId]`, then the page renders and the Roster is those participation rows.
- Given a membership with no participation row for the current season, when that person opens the league, then they get `notFound()` and the membership row remains.
- Given the superuser, when they open the league, then access is unchanged, they have no participation row, they are not on the Roster, and picks stay preview.
- Given the migration SQL and the backfill, when the stored league is checked, then no `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry` was deleted, and there is no renew route.
- Given a membership row is deleted, when the foreign key runs, then its participation rows are removed.

## Spec Change Log

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 20 findings — high 0, medium 6, low 10, false 4, maybe-false 0
- findings:
  - `[false]` `[reject]` A failed backfill after migrate 404s every non-superuser, and a bare Prisma deploy never writes rows — Without rows the league stays closed, which is the gate, and the wrapper exits non-zero. Docs already require `npm run db:migrate` and `db:migrate:deploy`.
  - `[low]` `[reject]` A superuser row written while `SUPERUSER_EMAIL` was blank is never removed, and seed or reset does not backfill — The first backfill with the email set writes no row. Seed creates no memberships. A later env change is not this story's deploy path, and deleting rows would be a new write.
  - `[low]` `[reject]` The backfill loader is a hand-rolled TypeScript hook — It ran against the configured database and wrote the rows. Replacing it is a new loader, not a direct correction.
  - `[false]` `[reject]` A null access result is described as a missing membership — The membership row is not deleted. Opening the league is `notFound()`, which the page does.
  - `[medium]` `[patch]` Access and roster tests stub `findFirst`, so the greatest-year rule is not locked — Access, the league page, the roster, accept, and signup now seed 2024 and 2025 and return a row only for the greatest year.
  - `[medium]` `[patch]` The backfill test never seeds two leagues — The backfill test now expects each league's own greatest year, and no row for a membership whose league has no season.
  - `[low]` `[reject]` The page superuser check cannot fail, picks preview is untested, and "membership remains" only watches an unused delete mock — The roster test excludes the superuser email when a row is present. Picks stay preview because `isParticipant` is already false. The loader never deletes.
  - `[false]` `[reject]` Signup skips the no-season case, create does not tie the season year to the participation year, and the focused test command omits those files — Accept covers the shared no-season helper. Create uses one `nflSeasonYear` for both writes. `npm test` runs the create, accept, and signup files.
  - `[false]` `[reject]` Participation does not cascade from `Season`, so dropping the greatest season 404s members — The story keys the row on the year, not a season id, and there is no season-delete action.
  - `[low]` `[reject]` The admin submission list and the note-recipient list can differ, and send still accepts any player membership — Submission status stays on memberships, as the story left it. After the backfill the roster matches except the superuser, who was already excluded. The send check is the existing player-membership check.
  - `[low]` `[patch]` `migrate dev --help` and `--create-only` still ran the backfill — The wrapper now returns before the backfill when those flags are present.
  - `[medium]` `[patch]` Access tests ignore which participation row was loaded — `get-league-access.test.ts` and the league page return a row only when the lookup membership and year are the seeded greatest-year pair.
  - `[medium]` `[patch]` Roster and invite lookups never have to choose the greatest season — Those fakes seed 2024 and 2025 and return 2025.
  - `[low]` `[patch]` The no-season roster branch is never executed — `listLeagueRoster` now has a case where `findFirst` is null and the roster is empty.
  - `[medium]` `[patch]` Migrate success never has to run the backfill — `scripts/prisma-env.test.ts` asserts the backfill script is spawned only after `migrate dev` or `migrate deploy` exits 0.
  - `[low]` `[reject]` Nothing migrates a database or deletes a membership to prove the cascade — The migration SQL states `ON DELETE CASCADE`. This story adds no membership-delete action.
  - `[medium]` `[patch]` The backfill tests do not run the migrate scripts — Same wrapper test as the migrate-success finding.
  - `[low]` `[reject]` "The membership remains" does not read the row back — The loader has no delete. The test still receives the membership from the mock.
  - `[low]` `[reject]` The page render does not include the layout or the picks page — The layout already calls `notFound()` when access is null, which the page test throws. Picks preview is the unchanged `isParticipant` flag.
  - `[low]` `[reject]` Create, accept, and signup tests do not open the league after the write — Opening is the page and `loadLeagueAccess` tests. These tests lock the transaction that writes the row.

## Design Notes

The current season is the greatest `nflSeasonYear`, the same row the banner already loads. The calendar year stays on the hub sentence. Using the calendar year would lock the 2024 league out in 2026 before renewal exists.

`SUPERUSER_EMAIL` is process env. The committed SQL creates the table and does not contain an address. The backfill runs in the migrate wrapper that already loads env, so a deploy that follows `docs/deployment.md` writes the rows and skips that email.

The page section titled Roster, and `listLeagueRoster`, are the roster. Standings still lists player memberships. After the backfill those sets match, except the superuser, who is already left out of player queries.

## Verification

**Commands:**
- `npm test -- src/lib/league/backfill-season-participations.test.ts src/lib/league/season-participation-schema.test.ts src/lib/league/get-league-access.test.ts src/lib/league/list-league-roster.test.ts src/app/(app)/leagues/[leagueId]/page.test.tsx` -- expected: the matrix, the open/roster cases, and the schema checks pass
- `npm test` -- expected: the suite passes

If `npm run db:migrate` cannot reach a database in this sandbox, commit the SQL and the backfill anyway. The unit tests are the check. Do not skip them.

## Auto Run Result

Status: done

A membership now has one `season_participations` row per year. The league opens, and the Roster lists, the current year's rows. The superuser stays off that list. The membership row stays.

Files changed:
- `prisma/schema.prisma` — `SeasonParticipation`, unique on membership and year, cascade on membership delete.
- `prisma/migrations/20261206183000_season_participations/migration.sql` — creates the table, the unique key, and the foreign key. No email and no other tables.
- `src/lib/league/backfill-season-participations.ts` — current-year rows for admins and members, skipping the configured superuser.
- `scripts/prisma-env.cjs` — runs that backfill after a successful `migrate dev` or `migrate deploy`, and skips `--help` and `--create-only`.
- `scripts/run-season-participation-backfill.cjs` — loads the backfill after migrate.
- `scripts/prisma-env.test.ts` — the backfill spawn runs only after a successful migrate.
- `src/lib/league/get-league-access.ts` — a non-superuser with no current-year row gets null.
- `src/lib/league/list-league-roster.ts` — the Roster is the current-year rows.
- `src/lib/league/upsert-current-year-participation.ts` — accept and signup write that year.
- `src/app/api/leagues/route.ts` — league create writes the creator's row unless they are the superuser.
- `src/lib/accept-league-invitation.ts` — the existing transaction writes the current-year row.
- `src/app/api/signup/invite/route.ts` — signup writes the same row.
- Tests for the backfill, schema, access, roster, page, create, accept, and signup. Commentary route tests stub the new lookups so existing admin calls still resolve.

Review findings:
- Patched: 3 medium entries and 2 low entries. The year lookups now have to be the greatest year. The backfill test covers two leagues. The migrate wrapper is tested, and `--help` / `--create-only` skip the backfill. The empty roster when a league has no season is tested. Patched counts this pass: high 0, medium 3 entries, low 2 entries.
- Deferred: none.
- Rejected: a failed backfill leaving the league closed is the gate. A blank superuser at backfill time, the TypeScript loader, the admin send list, and a live membership delete stay as they are. Participation stays keyed by year, not by `Season` id. The API copy for a closed member stays the existing not-a-member copy. Picks stay preview because the superuser is already not a participant.

Follow-up review: true. The greatest-year fakes and the migrate-wrapper test were added in this pass and have not been through another review.

Verification:
- `npm test` — 177 files, 1217 tests, passed. That includes the backfill, schema, access, roster, and league page files from the focused command.
- `npm run db:migrate:deploy` during implementation applied the migration and the backfill wrote 15 rows. A second run left the count at 15.

Residual risks:
- Standings, peer picks, submission status, export, and email queries still use memberships. After the backfill they match the Roster except the superuser.
- The cascade was checked as SQL text. No membership row was deleted in the database.
- The league page was rendered in tests, not in a signed-in browser.
