# Rubric review — League renewal spine

Verdict: **revise**

Altitude: feature. No parent spine. Brownfield. Capabilities judged: CAP-1 through CAP-4, as named in the spine.

The spine is a real consistency contract: season ledger, one current year, participation as the roster, one season-over function, renew-then-send, per-page `seasonYear`, and rename-name-only. It misses two places where the next level can still diverge, and one installed pin is wrong.

## Checklist

| Check | Result |
| --- | --- |
| Fixes the real divergence points for the level below and misses none | Fail. Participation's delete behavior is unset, and the post-commit mail outcome is unset. |
| Every AD Rule is enforceable and actually prevents its stated divergence | Pass for AD-1 through AD-5 and AD-7 through AD-11. AD-6 stops a rollback and a second send, and still leaves a retryable failure that the second confirm cannot repair. |
| Nothing under Deferred could let two units diverge | Fail. The Resend bullet locks the row and forbids a second send, and leaves the command result and the dialog free to disagree. |
| Named tech is an installed pin, not "latest upstream" | Fail on one row. Method is right. MUI does not match the lockfile. The other rows match. |
| Ratifies the brownfield codebase | Pass. Spot-checks below. AD-4 is a labeled assumption that changes access; it does not invent a false current rule. |
| Covers CAP-1 through CAP-4 | Pass. Each capability has a home and governing ADs. |
| Every owned dimension is decided, deferred, or an open question | Pass. The operational envelope is decided in AD-11, not silent. |
| Parent spine | Not applicable. |

## Findings

### 1. High — participation delete behavior is not decided

`season_participations` is a new child of `LeagueMembership`. The seed draws the link and AD-3 fixes uniqueness (membership + year). It does not fix `onDelete`.

Existing membership children already disagree, so a builder cannot copy "the" pattern:

- `Pick` and `LeaguePerson` cascade from membership.
- `AuditLogEntry` restricts membership delete.

User delete cascades to membership. League delete cascades to membership. A Restrict participation row makes those deletes fail. A Cascade row does not. The migration and any later membership delete are two units, and both choices look like ratification.

AD-1 only says renewal does not delete membership. That does not decide what happens when some other command deletes a user or a league.

**Disposition:** autofix. State that participation cascades with the membership (same as `Pick` and `LeaguePerson`).

### 2. High — Deferred mail failure still lets the confirm UI and the command diverge

AD-6 prevents the failure mode it names: a send error must not roll the new season back, and a second confirm creates nothing and sends nothing. Deferred repeats that and refuses a dedicated resend.

What remains open is the result of that first send:

- One unit returns a retryable error and leaves the dialog open (the transaction-failure rule, applied to mail).
- Another closes the dialog and reports unsent invites (the existing `POST /api/leagues/[leagueId]/invitations` shape: commit, then `sendInvitationEmail`, then `{ created, sent, failed }` with 200).

A retry cannot send. The first choice drops the invites and tells the admin to try a command that AD-6 requires to no-op. That is a real fork between the renew command and the banner dialog, and it sits under Deferred.

**Disposition:** autofix. On commit success, close the dialog even if send fails. Report unsent invites. Do not treat send failure as a failed renew.

### 3. Medium — MUI is not the installed pin

The stack says these are installed versions and that the spine does not upgrade them. The lockfile matches Next.js 16.2.2, React 19.2.4, Prisma 7.8.0 (`prisma` and `@prisma/client`), Auth.js `next-auth` 5.0.0-beta.30, Zod 4.3.6, and Resend 6.17.1.

MUI does not. `package.json` declares `@mui/material` `^7.3.9`. The lockfile installs `7.3.11`. The spine's `7.3.9` is the range floor, not the pin. Neon is correctly left as the provisioned database, not a fake package version.

**Disposition:** autofix. Set MUI to 7.3.11.

### 4. Medium — the auth convention over-binds accept

Consistency Conventions say mutations resolve the session, then require a league admin or the superuser. That fits renew (AD-6) and rename (AD-10). It does not fit accept.

AD-7 keeps `acceptLeagueInvitation` on the existing transaction and forbids a second signup path. Accept is how a member, including a returning member, joins the new year. An admin gate there is the divergence AD-7 exists to stop.

The cookie-origin guard, `{ error: { code, message } }`, 401 for signed out, and Zod on the rename body match the league routes that already use `assertCookieSessionMutationOrigin`.

**Disposition:** autofix. Limit the admin-or-superuser line to renew and rename.

## Tail

Plus 2 more, both low:

- AD-3's migration says "the league's then-current season" and does not repeat AD-2's definition (greatest `nflSeasonYear` for that league). `getCurrentNflSeasonYear` is UTC year or `NFL_SEASON_YEAR`, and the deferred January gap is real. A migration that calls the clock backfills the wrong year. **Disposition:** autofix one clause in AD-3. The clock rule already points this way.
- AD-4's behavior is clear (a non-superuser opens a league only with a current-season participation row) and does not name `resolveLeagueAccess` / `getLeagueAccess`, which today allows any membership or the superuser. **Disposition:** autofix the helper name. Ignore if the behavioral line is considered enough.

Ignored, not a miss: AD-8's "those rows" versus "this user's rows" already splits standings (the year's `BookRow`s) from history (this user). There is no book standings implementation to ratify; pointing both stores at `rankBiggestLosers` is enough at this altitude.

## Spot-checks

Checked only where a rule might have been invented. Not a codebase tour.

- `League.name` is `@unique`. Season fields named in AD-9 exist, including `simulationWeekCount`, `preSeasonInitializedAt`, `firstCompetitionWeekLockedAt`, and `simulatedCurrentWeek`. Unique season key is `[leagueId, nflSeasonYear]`.
- Roles are `ADMIN` and `MEMBER`. `isLeagueParticipantRole` treats both as players. Superuser is an email (`SUPERUSER_EMAIL`), and `resolveLeagueAccess` strips participant from a superuser who also has an admin membership. AD-3's "player membership" and "a superuser gets no row" match that. AD-4's assumption is a real change from membership-or-superuser access, and it is marked as an assumption.
- `getCurrentNflSeasonYear` is UTC year unless `NFL_SEASON_YEAR` is set. Deferred text matches.
- `finalizedCompetitionWeekNumbers` ignores an empty game list. `resolveGamesForLeague`, `sendInvitationEmail`, `acceptLeagueInvitation`, and `rankBiggestLosers` exist.
- `POST /api/leagues/[leagueId]/invitations` returns 409 `ALREADY_MEMBER` before create. AD-6's refusal to use that route or that rejection matches the code. `PATCH /api/leagues/[leagueId]` does not exist yet; that route file is DELETE only, so the rename patch does not collide with a wider settings update.
- Audit rows are for pick overrides, not every league write. AD-1's "do not delete `AuditLogEntry`" does not invent a renew audit requirement.

## Operational envelope

Not a finding. AD-11 decides it: confirm runs in the request, mail stays Resend, the table ships by the existing Prisma migration on Neon, host stays Vercel, no new provider, no new env var. Cron, queue, and a second mail provider are named and refused.

## Capability coverage

- CAP-1 Off-season banner: one season-over function, admin or superuser, landing route only, hidden until the new current season is over (AD-2, AD-5).
- CAP-2 Confirm, invite, accept: append season, admin participation, member invites, existing token and accept path, unopened new season (AD-1, AD-3, AD-6, AD-7, AD-9), with finding 2 on the send failure result.
- CAP-3 Year control: per-page `seasonYear`, participation plus book years, pick store versus book store, biggest loser on either store, excluded pages named (AD-2, AD-8).
- CAP-4 Rename: name only, trim, blank rejected, existing unique name as the race lock, one dialog (AD-10).
