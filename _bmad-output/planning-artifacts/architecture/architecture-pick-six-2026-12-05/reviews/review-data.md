# Data-integrity review — League renewal

- **Target:** `ARCHITECTURE-SPINE.md` (feature spine, draft, updated 2026-12-06). The spine was not edited.
- **Schema:** `prisma/schema.prisma` only, spot-checked for the constraints below. Invitation behavior that is not in the Prisma model was read from `prisma/migrations/20260412140000_invitations_one_pending_per_league_email/migration.sql`.
- **Question:** Can AD-3 and AD-6 be implemented without deleting `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, or `AuditLogEntry`; without a second person for a returning member; and without inviting someone who was not in the ended season?
- **Verdict:** **pass.** No rule is blocked by this schema. No pair of legal renew or accept writes splits one person.

---

## Schema spot-check

| Claim | Schema | Result |
| --- | --- | --- |
| `LeagueMembership` is unique on user and league | `@@unique([userId, leagueId])` | Matches |
| `Pick` cascades when that membership is deleted | `Pick.leagueMembership` `onDelete: Cascade` | Matches |
| `LeaguePerson` cascades when that membership is deleted | `LeaguePerson.membership` `onDelete: Cascade` | Matches |
| `AuditLogEntry` restricts membership delete | `adminMembership` and `targetMembership` both `onDelete: Restrict` | Matches |
| `Season` is unique on league and year | `@@unique([leagueId, nflSeasonYear])` | Matches |
| `BookRow` is unique on person, year, and week | `@@unique([leaguePersonId, nflSeasonYear, weekNumber])` | Matches |
| `League.name` is unique | `name String @unique` | Matches |

Two cascade hops sit under the membership delete and matter for AD-1. `BookRow.leaguePerson` is `onDelete: Cascade`, so a membership delete removes the linked person and then that person's book rows. `Pick.season` is also `onDelete: Cascade`, so a season delete removes that season's picks. Renewal never needs either delete.

`LeaguePerson.leagueMembershipId` is optional and `@unique`. One membership has at most one person. Many persons in the same league may keep a null membership id, because Postgres treats those nulls as distinct. A second person that points at the same membership is an illegal write.

---

## Renewal does not delete the protected rows

AD-1 forbids deleting `League`, `LeagueMembership`, `LeaguePerson`, `Pick`, `BookRow`, and `AuditLogEntry`. AD-6's transaction inserts the next `Season`, inserts the new year's admin participation rows, and inserts `Invitation` rows. AD-7 adds a participation row on the existing accept transaction. AD-10 updates `League.name` only.

None of those writes require a delete:

- The next season is a new row. `@@unique([leagueId, nflSeasonYear])` rejects a second insert of the same year, which is the race lock AD-6 names. The loser rolls back. The winner's season stays.
- Participation is a new table, unique on membership and year. The new year is the ended year plus one, so it does not collide with the ended year's row. The old `Season` and its `Pick` rows stay.
- A returning member already has the one membership for that user and league. Accept's existing upsert updates that row in place. The unique key is what makes a second membership illegal, so "do not apply the already-a-member rejection" does not require deleting or replacing the membership.
- Invitations are their own table. Creating one does not touch membership, person, pick, book, or audit rows. `Invitation` is not on AD-1's do-not-delete list. The partial unique index `invitations_league_id_invited_email_pending_key` allows the insert once any pending row for that league and email is consumed. Consuming it sets `consumedAt`. That is the current invite transaction, and it is not a delete of a protected row.

Deleting a membership is the write that would destroy history, and it is often impossible. `Pick` and `LeaguePerson` cascade from it, and the person cascade takes `BookRow` with it. `AuditLogEntry` restrict on both the admin membership and the target membership rejects the delete while an audit row still points at that membership. AD-1's ban matches the only way to keep those rows.

---

## A returning member stays one person

A returning member is a user who already has a `LeagueMembership` for this league. `@@unique([userId, leagueId])` keeps that to one row. `User.email` is unique, so the invite email resolves to that same user rather than a second account.

The person link is the optional unique `leagueMembershipId`. AD-3 tells accept to write the current year's participation and not to create a person when that membership already has one. That skip is the legal write. A second insert with the same `leagueMembershipId` violates the unique constraint, so it is not a second legal write.

Renew itself does not insert a `LeaguePerson`. It writes participation for admins who already have an ended-year row, and invitations for members. Participation hangs off the membership in the structural seed (`LeagueMembership ||--o{ SeasonParticipation`), not off a new person. The ended-year migration writes participation for existing player memberships and does not create persons.

The schema can hold an extra person only when `leagueMembershipId` is null. Nothing in AD-3 or AD-6 inserts that unlinked row, and nothing in those rules inserts a linked person beside one the membership already has. A book-only person with a null membership is a different row for someone who has no membership. They are not a returning member, they have no ended-year participation row, and AD-6 does not invite them. Their book rows stay because AD-1 does not delete `LeaguePerson` or `BookRow`.

The commentary runner still creates a person only when a player membership has none (`ensureLeaguePersons`). AD-3 leaves that runner alone. If the membership already has a person, the runner creates none. If it has none, the runner creates the first linked person, and the unique constraint stops a second. That is one person, not a split.

---

## Invites stay inside the ended season

AD-6 creates an invitation for every membership with role `MEMBER` that has an ended-year participation row, except the superuser email, including a member with no picks. AD-3 defines that row as membership in the year, including a year with no picks, and says renewal does not add an ended-year row for a membership that lacks one.

The invite set is therefore a subset of ended-year participants:

- A membership with no ended-year participation row is not invited. Role `MEMBER` alone is not enough. AD-4 already says the membership row does not grant access.
- Role is a single value, `ADMIN` or `MEMBER`. Admins who already participate get a new-year participation row and no invitation. They are not sent through accept, so accept cannot open a second person for them.
- A superuser email is excluded from the invite set, and AD-3 gives a superuser no participation row. `LeagueMembershipRole` has no superuser value. The exclusion is the configured email, which is how the app already identifies that account.
- Picks are not the cohort. `Pick` is optional on the membership. A member with an ended-year participation row and zero picks still matches AD-6, and the book unique key is irrelevant because renew does not write `BookRow`.
- One user has one email and one membership per league, so one participating member produces one invitation email. The pending-invite unique key cannot fan that email out to a second person.

Someone who was not in the ended season can still accept a pending invitation that renew did not create. That path is the existing invite route, which AD-6 says renew is not. Renew's own insert set does not include them.

---

## Rules checked and left standing

- **AD-1.** Implementable by inserting a season and not deleting. The schema makes the forbidden membership delete the destructive one.
- **AD-2 and AD-9.** The new season is another `(leagueId, nflSeasonYear)` row. `firstCompetitionWeek`, `simulationWeekCount`, `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek` already exist on `Season`, with the nullability AD-9 needs.
- **AD-3.** The participation unique key is new, and it does not collide with `Pick`, `BookRow`, or `LeaguePerson`. The person rule fits the existing one-person-per-membership unique.
- **AD-6 and AD-7.** Invitation insert, season unique as the race lock, and accept-time participation all fit. The already-a-member rejection is application code. The membership unique key is what accept must keep using.
- **AD-8.** Year reads use the linked person. There is only one linked person per membership, so the book years for a returning member are that person's `BookRow`s. Renew does not write a competing book row.
- **AD-10.** `League.name @unique` is the race lock the rule names.

No AD in the participation or renew path asks for a write this schema will reject, and none requires a write the schema would have to satisfy by deleting a protected row or by inserting a second person.
