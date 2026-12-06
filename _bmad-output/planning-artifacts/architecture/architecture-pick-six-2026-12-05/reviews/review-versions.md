# Versions review — League renewal spine

Spine: `ARCHITECTURE-SPINE.md` (not edited). Brownfield. Each Stack row was checked against `package.json`. A pin that matches the version in `package.json` passes even when the lockfile or upstream has resolved a newer build. Named code facts were checked only where the spine treats them as existing: `getCurrentNflSeasonYear`, `finalizedCompetitionWeekNumbers`, `resolveGamesForLeague`, `acceptLeagueInvitation`, `sendInvitationEmail`, `rankBiggestLosers`, `League.name` unique, `Pick` and `LeaguePerson` `onDelete`, the invitations route `ALREADY_MEMBER` behavior, and Neon, Vercel, and Resend as the host and mail.

Verdict: **pass**.

No Stack version disagrees with `package.json`. No name the spine treats as an existing fact is missing from the repo.

---

## Stack

| Spine row | `package.json` | Result |
| --- | --- | --- |
| Next.js 16.2.2 | `next` `16.2.2` (exact). `eslint-config-next` is the same pin. | Pass |
| React 19.2.4 | `react` and `react-dom` `19.2.4` (exact). Lockfile resolves both to 19.2.4. | Pass |
| MUI 7.3.9 | `@mui/material` `^7.3.9` and `@mui/material-nextjs` `^7.3.9`. | Pass |
| Prisma 7.8.0 | `prisma` and `@prisma/client` `^7.8.0`. Lockfile resolves both to 7.8.0. | Pass |
| Auth.js (`next-auth`) 5.0.0-beta.30 | `next-auth` `^5.0.0-beta.30`. Lockfile resolves 5.0.0-beta.30. | Pass |
| Zod 4.3.6 | `zod` `^4.3.6`. Lockfile resolves 4.3.6. | Pass |
| Resend 6.17.1 | `resend` `^6.17.1`. Lockfile resolves 6.17.1. | Pass |
| PostgreSQL — Neon, as already provisioned | Not an npm version. `.env.example` documents Neon pooled and direct URLs for this app. The local `DATABASE_URL` host is a Neon endpoint. | Pass |

The spine's line "Installed versions. The app already runs these. This spine does not upgrade them." matches those rows. This review did not look up newer releases on the web. A newer upstream release would not fail a pin that matches `package.json`.

Two sibling packages sit off the single row and are not mismatches:

- `@mui/icons-material` is `^7.3.11` in `package.json`, and the lockfile resolves `@mui/material` to 7.3.11 because of the caret on `^7.3.9`. `@mui/material-nextjs` stays at 7.3.9. The MUI row matches the `@mui/material` specifier. Do not revise it to 7.3.11.
- `@prisma/adapter-pg` is `^7.7.0` (lockfile 7.7.0). The Prisma row is the CLI and client at 7.8.0.

## Named code facts

| Spine claim | Repo | Result |
| --- | --- | --- |
| `getCurrentNflSeasonYear` is the process clock, and Deferred keeps it as UTC year or `NFL_SEASON_YEAR`. | `src/lib/league/nfl-season.ts` returns `NFL_SEASON_YEAR` when that value is an integer from 2000 through 2100, otherwise `now.getUTCFullYear()`. NFL sync and week-close crons call it (`sync-nfl-schedule`, `sync-nfl-results`, `week-close`, `get-active-league-ids`). | Pass. The function exists and matches the deferred clock. AD-2's limit to sync and crons is the future rule; league pages still call it today. |
| Season-over uses `finalizedCompetitionWeekNumbers` on games from `resolveGamesForLeague`. An empty game list is not over. Test final week is `simulationWeekCount` when set, otherwise 18. | `finalizedCompetitionWeekNumbers` is in `src/lib/scoring/record-tally.ts`. It returns competition weeks that have at least one game and are fully finalized, so an empty list yields no week. `resolveGamesForLeague` is in `src/lib/nfl/resolve-games-for-league.ts` and reads canonical games or that league's sim games for `leagueId` and `nflSeasonYear`. `Season.simulationWeekCount` is optional on `prisma/schema.prisma`. | Pass |
| Renew sends with `sendInvitationEmail` and does not apply the invitations route's already-a-member rejection. | `sendInvitationEmail` is in `src/lib/email/send-invitation-email.ts` and sends through the Resend client and `InvitationEmail`. `POST` `src/app/api/leagues/[leagueId]/invitations/route.ts` returns 409 `{ error: { code: "ALREADY_MEMBER" } }` when an invited email already has a membership, then sends with `sendInvitationEmail` only for emails that pass. Token creation and `INVITATION_TTL_MS` (14 days) live on that route. | Pass. `ALREADY_MEMBER` is real. AD-6 correctly refuses to reuse that rejection for people who are already members. |
| `acceptLeagueInvitation` is the existing accept transaction, and a superuser email cannot accept. | `src/lib/accept-league-invitation.ts` runs `prisma.$transaction`. It throws `INVITE_BAD` when `isSuperuserEmail` matches the user or the invited email. It upserts membership and consumes the invite. It does not yet write a participation row; AD-7 is the change to add inside this transaction. | Pass |
| Standings biggest loser goes through `rankBiggestLosers`. | `src/lib/scoring/rank-biggest-losers.ts` exports it. `src/app/(app)/leagues/[leagueId]/standings/page.tsx` renders `rankBiggestLosers(standings)`. | Pass |
| `League.name` unique is the rename race lock. | `prisma/schema.prisma` `model League`: `name String @unique`. The schema comment says the name is globally unique. | Pass |
| A membership delete cascades the book, which is why renewal must not delete membership or person rows. | `LeaguePerson.membership` is `onDelete: Cascade`. `BookRow.leaguePerson` is `onDelete: Cascade`. `Pick.leagueMembership` and `Pick.season` are `onDelete: Cascade`. Deleting a membership deletes its `LeaguePerson`, that person's `BookRow`s, and that membership's `Pick`s. | Pass |
| Hosting stays Vercel. Mail stays the existing Resend invitation send. Participation ships by the existing Prisma migration path on Neon. | `vercel.json` schedules the existing crons, including NFL sync. `sendInvitationEmail` calls `resend.emails.send`. Prisma scripts are `npm run db:migrate` and `db:migrate:deploy` via `scripts/prisma-env.cjs`. Neon is the documented and configured Postgres host above. | Pass |

Proposed names that are not in the repo yet (`season_participations`, `POST /api/leagues/[leagueId]/renewal`, the renew command) are the feature this spine specifies. They are not claimed as current code.
