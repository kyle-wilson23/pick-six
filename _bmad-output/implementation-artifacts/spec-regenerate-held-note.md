---
title: 'Regenerate the held note from the admin button'
type: 'feature'
created: '2026-12-02'
status: 'in-review'
route: 'dispatch'
baseline_commit: '2f230349359cb29a6d17dca5efdf1bdbf03a0bd5'
review_loop_iteration: 1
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
- If the runner throws and leaves no row, restore the snapshotted row with its own status, sentences, and `spendUsd`. A stored stop replaces the previous note and is returned as `NOT_STORED`. Weekly Email then shows no sentences.

**Never:**
- Do not change `runCommentary`'s existing-row return. A Tuesday send or retry must still skip the model when that week's row exists.
- Do not delete or rewrite a `STARTED` row. That race stays deferred.
- Do not add a confirmation, a new control, or a member-facing surface.
- Do not resend mail, or change `commentaryDebug` or the ceiling.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Completed note | Row is `COMPLETED` | Delete it, call the model, store a new `COMPLETED` row, page shows the new sentences | A stored stop replaces it and the section goes blank. A throw with nothing stored restores the completed row |
| Stopped note | Row is `STOPPED` | Remove it and call the runner, as today | Throw with nothing stored restores it. A stored stop returns `NOT_STORED` |
| No row | No row this week | First run, model is called | `NO_ACTIVE_WEEK` returns before any delete or model call |
| In progress | Row is `STARTED` | No delete, no model call. Runner stops it as "unfinished run" | Button reports `NOT_STORED` |
| Digest send | Any existing row | `runCommentary` does not call the model and does not replace the row | Unchanged |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/write-held-commentary.ts` — button writer. Loads the row (~48–52), snapshots and deletes only `STOPPED` (~52–56), and `restoreStoppedRow` (~84–108) recreates a missing row as `STOPPED` after a throw. Snapshot a `COMPLETED` row too, delete both statuses, and restore whichever snapshot was taken with its own status. Leave a stored stop in place.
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
- [ ] `src/lib/commentary/write-held-commentary.ts` -- delete this week's `COMPLETED` row as well as a `STOPPED` row before `runCommentary`, and restore that snapshot with its own status only when the runner throws and leaves no row -- a second click writes a new note, and a stored stop replaces the old one
- [ ] `src/lib/commentary/write-held-commentary.test.ts` -- assert a completed row is removed before the runner, the runner is called, no digest is sent, a throw restores the completed row, and a stored stop does not -- the mock must not hide the early return
- [ ] `src/lib/commentary/run-commentary.test.ts` -- re-run the existing-row test without editing the runner -- the Tuesday send still does not rewrite

**Acceptance Criteria:**
- Given this week's held note is completed, when the superuser clicks "Write the held note," then that note is discarded, the model runs again from an empty spend, and Weekly Email shows the new sentences.
- Given the Tuesday digest runs for a week that already has a row, when that send calls the runner, then the model is not called and the row is not replaced.
- Given this week's row is `STARTED`, when the button is clicked, then that row is not deleted and the model is not called.

## Implementation Notes

- `writeHeldCommentary` snapshots a `COMPLETED` or `STOPPED` row, deletes both statuses, then calls `runCommentary`. The snapshot is restored with its own status only when that call throws and leaves no row. A stored stop stays and returns `NOT_STORED`.
- The button refreshes on `NOT_STORED` so Weekly Email reloads. `heldCommentarySentences` hides a stopped run, so the section goes blank. A `NO_ACTIVE_WEEK` rejection still does not refresh.
- `runCommentary` is unchanged. Delete and restore are separate statements, so a crash between them can drop the snapshotted note.
- Review loop 1 reverted that implementation. The week has no row between the delete and the new insert, and the spec does not say what a crash or an overlapping Tuesday send should do in that gap.

## Spec Change Log

## Review Triage Log

### 2026-12-02 — Review pass 1

- `[low]` `[reject]` The Code Map still describes the old writer and says the button has no UI change. The frozen block and the implementation notes already state the new behavior. The fix is an edit to this spec.
- `[medium]` `[intent_gap]` `deleteMany` then `runCommentary` leaves no row until the runner inserts one. A process death in that gap never throws, so the completed note is not restored. Same empty gap: a Tuesday send calls `runCommentary`, finds nothing, and starts its own run.
- `[low]` `[reject]` No writer test asserts the replacement row's spend starts at 0. The runner still creates that row at `spendUsd` 0, and these tests mock it. No user-facing miss.
- `[low]` `[reject]` HTTP 500 does not refresh the page. A throw that restores the snapshot leaves the same sentences on screen. Runner failures that store a stop return 409 and do refresh.
- `[low]` `[reject]` One button test still posts HTTP 200 `{ status: "STOPPED" }`, which the route does not emit, and the spec's verification command omits the button file. The 409 `NOT_STORED` test covers the route's real body, and that file was run.
- `[false]` `[reject]` `REPLACED_RUN_STATUSES` and `replacedSnapshot` both name `COMPLETED` and `STOPPED`. Nothing currently deletes a status it did not snapshot.
- `[false]` `[reject]` The restore test can call `create` without asserting `deleteMany`. The success test asserts that delete on the same path, which always deletes before the try. `earlierKeptSentences` is inside the unchanged runner.
- `[medium]` `[intent_gap]` A `COMPLETED` row inserted after the snapshot read is included in `deleteMany`, and a null snapshot cannot restore it.
- `[medium]` `[intent_gap]` Killing the process during `runCommentary` after `deleteMany` drops the completed note while the page still shows it.
- `[low]` `[reject]` If restoring the snapshot throws, that error replaces the runner error and the note stays missing. That requires the runner to throw and the restore write to throw.
- `[false]` `[reject]` A throw after the runner has inserted a row leaves that row and does not restore the snapshot. The spec restores only when no row remains, and it does not delete a `STARTED` row.
- Verification-gap layer: no findings.

## Design Notes

Epic 10.2 keeps the Tuesday send idempotent by returning the existing row. The button is the only caller allowed to clear that row first. Clearing it in `writeHeldCommentary`, not inside `runCommentary`, leaves the send path alone. `deferred-work.md` already records the `STARTED` race; this spec does not touch it.

## Verification

**Commands:**
- `npm test -- src/lib/commentary/write-held-commentary.test.ts src/lib/commentary/run-commentary.test.ts` -- expected: both pass, including a completed-row regenerate case and the unchanged existing-row case
