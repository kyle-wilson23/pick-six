---
title: 'Regenerate the held note from the admin button'
type: 'feature'
created: '2026-12-02'
status: 'draft'
route: 'dispatch'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** "Write the held note" does not write a new note when this week already has one. `writeHeldCommentary` deletes only a `STOPPED` row. `runCommentary` then returns the existing row and does not call the model, so a completed note comes back unchanged.

**Approach:** That button deletes this week's completed note, then runs commentary again for the same league, season, and week. The new run starts empty and replaces the stored sentences. A Tuesday send still does not rewrite a row that is already there.

## Boundaries & Constraints

**Always:**
- `writeHeldCommentary` deletes this week's `COMPLETED` row, and still deletes a `STOPPED` row, before `runCommentary`.
- The replacement is a new row: new id, `spendUsd` from 0, model calls until three confirmed lines or the league ceiling, same checker and quiet sentence.
- Other weeks' stored sentences stay in "Already said." This week's deleted sentences do not.
- The button still does not send the digest or change its sent time. Route, superuser gate, and button label stay.

**Never:**
- Do not change `runCommentary`'s existing-row return. A Tuesday send or retry must still skip the model when that week's row exists.
- Do not delete or rewrite a `STARTED` row. That race stays deferred.
- Do not add a confirmation, a new control, or a member-facing surface.
- Do not resend mail, or change `commentaryDebug` or the ceiling.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Completed note | Row is `COMPLETED` | Delete it, call the model, store a new `COMPLETED` row, page shows the new sentences | A new stop or a throw is the open question |
| Stopped note | Row is `STOPPED` | Remove it and call the runner, as today | Throw with nothing stored restores it. A stored stop returns `NOT_STORED` |
| No row | No row this week | First run, model is called | `NO_ACTIVE_WEEK` returns before any delete or model call |
| In progress | Row is `STARTED` | No delete, no model call. Runner stops it as "unfinished run" | Button reports `NOT_STORED` |
| Digest send | Any existing row | `runCommentary` does not call the model and does not replace the row | Unchanged |

</frozen-after-approval>

## Open Questions

- When the button has deleted a completed note and the new run does not finish as `COMPLETED`, what should Weekly Email show? **Keep the previous note** (on a throw or a stored stop, restore that row with its sentences and spend, and show the error) / **Restore only on a throw** (a stored stop replaces the note and the section goes blank; a throw puts the completed row back) / **Replace either way** (a failed click leaves no completed note).

## Code Map

- `src/lib/commentary/write-held-commentary.ts` — button writer. Loads the row (~48–52), snapshots and deletes only `STOPPED` (~52–56), restores that snapshot as `STOPPED` after a throw (~84–108). Delete `COMPLETED` here too. A restored completed row keeps its own status, sentences, and `spendUsd`.
- `src/lib/commentary/run-commentary.ts` `handleExisting` (~129–145) and `if (existing) return` (~150–159) — leave unchanged. Do not add a regenerate flag.
- `src/lib/commentary/run-commentary.test.ts` (~501–538) — existing row does not call the model. Must stay passing.
- `src/lib/email/send-tuesday-digest.ts` (~128–136) — other caller. Still relies on that early return.
- `src/lib/commentary/write-held-commentary.test.ts` — stopped-row delete assertion (~88–95) must match the wider delete. Add the completed-row case. Digest send stays uncalled.
- `src/app/api/leagues/[leagueId]/commentary-run/route.ts` — superuser POST. Same JSON. No contract change.
- `src/components/admin/WriteHeldCommentaryButton.tsx` — posts and refreshes on a completed body. No UI change.
- `src/app/(app)/leagues/[leagueId]/admin/page.tsx` (~220–228) — button only for the superuser while `commentaryDebug` is on. `heldCommentarySentences` shows a completed run and hides every other status.
- `prisma/schema.prisma` `CommentaryRun` (~433–448) — one row per league, season, and week. No migration.

## Tasks & Acceptance

**Execution:**
- [ ] `src/lib/commentary/write-held-commentary.ts` -- delete this week's `COMPLETED` row as well as a `STOPPED` row before `runCommentary`, and snapshot the completed row so the resolved failure choice can restore it with its own status -- a second click writes a new note
- [ ] `src/lib/commentary/write-held-commentary.test.ts` -- assert a completed row is removed before the runner, the runner is called, no digest is sent, and the resolved failure choice holds -- the mock must not hide the early return
- [ ] `src/lib/commentary/run-commentary.test.ts` -- re-run the existing-row test without editing the runner -- the Tuesday send still does not rewrite

**Acceptance Criteria:**
- Given this week's held note is completed, when the superuser clicks "Write the held note," then that note is discarded, the model runs again from an empty spend, and Weekly Email shows the new sentences.
- Given the Tuesday digest runs for a week that already has a row, when that send calls the runner, then the model is not called and the row is not replaced.
- Given this week's row is `STARTED`, when the button is clicked, then that row is not deleted and the model is not called.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

Epic 10.2 keeps the Tuesday send idempotent by returning the existing row. The button is the only caller allowed to clear that row first. Clearing it in `writeHeldCommentary`, not inside `runCommentary`, leaves the send path alone. `deferred-work.md` already records the `STARTED` race; this spec does not touch it.

## Verification

**Commands:**
- `npm test -- src/lib/commentary/write-held-commentary.test.ts src/lib/commentary/run-commentary.test.ts` -- expected: both pass, including a completed-row regenerate case and the unchanged existing-row case
