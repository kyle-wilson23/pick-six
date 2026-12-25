# Versions update check — League renewal spine

Spine: `ARCHITECTURE-SPINE.md` (not edited). Checked only the two claims named for this pass.

Verdict: **pass**.

## Claims

| Claim | Evidence | Result |
| --- | --- | --- |
| Deleting `LeagueMembership` cascades `Pick` and `LeaguePerson`, and `AuditLogEntry` restricts that delete (AD-4: the membership row stays). | `prisma/schema.prisma`: `Pick.leagueMembership` `onDelete: Cascade`; `LeaguePerson.membership` `onDelete: Cascade`; `AuditLogEntry.adminMembership` and `AuditLogEntry.targetMembership` both `onDelete: Restrict`. | Pass |
| Stack row MUI (`@mui/material`) is 7.3.11, and the lockfile resolves `@mui/material` to 7.3.11. | Spine Stack table: `7.3.11`. `package-lock.json` `node_modules/@mui/material` `version` `7.3.11`, resolved `material-7.3.11.tgz`. | Pass |

No false claim.
