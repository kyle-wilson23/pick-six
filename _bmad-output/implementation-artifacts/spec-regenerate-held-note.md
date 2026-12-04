---
title: 'Regenerate the held note from the admin button'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: '2f230349359cb29a6d17dca5efdf1bdbf03a0bd5'
review_loop_iteration: 1
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** "Write the held note" does not write a new note when this week already has one. `writeHeldCommentary` deletes only a `STOPPED` row. `runCommentary` then returns the existing row and does not call the model, so a completed note comes back unchanged.

**Approach:** The button runs a new pass while the completed note stays stored. Only a finished pass replaces that note. A stop, a throw, a crash, or an overlapping Tuesday send still sees the old sentences.

## Boundaries & Constraints

**Always:**
- A `COMPLETED` row keeps its status, sentences, and `spendUsd` until the new pass itself completes. The same row is then updated: new sentences, that pass's spend from zero, `stopReason` null, status still `COMPLETED`. The quiet sentence counts as a finished pass and replaces the note.
- The pass uses the same checker, ceiling, and quiet sentence as any other run. Other weeks' completed sentences stay in "Already said." This week's current sentences do not.
- A stop or a throw does not write the row. The button reports `NOT_STORED` for a stop, and Weekly Email still shows the old sentences. A throw leaves those sentences in place.
- A `STOPPED` row is still deleted, then `runCommentary` runs, as today. No row still means a first run. `NO_ACTIVE_WEEK` returns before any delete or model call.
- The Tuesday send keeps today's rule: an existing row is returned and the model is not called. During a regenerate the row is still `COMPLETED`, so the send returns the old sentences.
- The button still does not send the digest or change its sent time. Route, superuser gate, and button label stay.

**Never:**
- Do not delete a `COMPLETED` row, and do not set it to `STARTED` or `STOPPED`, before the new pass completes. A digest that sees `STARTED` would stop the note.
- Do not change `runCommentary`'s existing-row return. A Tuesday send or retry must still skip the model when that week's row exists.
- Do not delete or rewrite a `STARTED` row. That race stays deferred.
- Do not add a confirmation, a new control, or a member-facing surface.
- Do not resend mail, or change `commentaryDebug` or the ceiling.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Completed note | Row is `COMPLETED` | The row stays until the pass finishes, then its sentences update and the page shows them | A stop or a throw leaves the row unchanged and the old sentences stay on screen |
| Quiet pass | Completed row, new pass confirms nothing | The quiet sentence replaces the old sentences | N/A |
| Stopped note | Row is `STOPPED` | Remove it and call the runner, as today | Throw with nothing stored restores it. A stored stop returns `NOT_STORED` |
| No row | No row this week | First run, model is called | `NO_ACTIVE_WEEK` returns before any delete or model call |
| In progress | Row is `STARTED` | No delete, no model call. Runner stops it as "unfinished run" | Button reports `NOT_STORED` |
| Digest during regenerate | Row still `COMPLETED` | `runCommentary` does not call the model and returns the old sentences | Unchanged |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/write-held-commentary.ts` — button writer. Today it snapshots only a `STOPPED` row (~52), deletes only that status (~54–56), calls `runCommentary` (~59), and `restoreStoppedRow` (~84–108) puts a stopped row back after a throw. For `COMPLETED`, do not delete and do not call that early-return path. Call a pass that leaves the row alone until it completes, then update that row. A stop or a throw returns without that update.
- `src/lib/commentary/run-commentary.ts` — `handleExisting` (~129–145) and `if (existing) return` (~150–159) stay the digest behavior. Reuse the loop after that return: ceiling, `generateText`, `confirmCommentaryLines`, `QUIET_WEEK_SENTENCE`, and `earlierKeptSentences` (~94–108). Pass the completed row's id into `earlierKeptSentences` so this week's sentences are excluded. Do not call `finishStopped` (~111–127) or the mid-loop `update` (~267–270) on that row. Those writes are what would replace the note before the pass completes.
- `src/lib/commentary/run-commentary.test.ts` (~501–538) — an existing row does not call the model. Must stay passing, and the default call must keep that return.
- `src/lib/commentary/write-held-commentary.test.ts` — add the completed-row cases: success updates sentences and does not delete first; a stop and a throw leave the previous sentences; no digest send. Stopped-row behavior stays.
- `src/lib/email/send-tuesday-digest.ts` (~128–136) — still calls `runCommentary` with no extra argument.
- `src/app/api/leagues/[leagueId]/commentary-run/route.ts` — same JSON. No contract change.
- `src/components/admin/WriteHeldCommentaryButton.tsx` — refreshes only after a completed body. A `NOT_STORED` response leaves the server-rendered sentences, which are still the old note. No UI change.
- `src/lib/commentary/digest-sentences.ts` `heldCommentarySentences` — a completed run's sentences stay visible. Do not change it.
- `prisma/schema.prisma` `CommentaryRun` (~433–448) — one row per league, season, and week. No migration. The completed row has to stay that row for the whole pass.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- add a pass the button can call for a `COMPLETED` row that spends from zero and writes that row only when the pass completes -- the digest call still returns an existing row with no model call
- [x] `src/lib/commentary/write-held-commentary.ts` -- on a completed row, call that pass and skip the delete; keep today's delete-and-run for a stopped row -- a second click writes a new note without clearing the week first
- [x] `src/lib/commentary/write-held-commentary.test.ts` -- cover a finished pass replacing sentences, a stop and a throw leaving them, no digest send, and the existing stopped-row cases -- the mock must not hide an early return that skips the model
- [x] `src/lib/commentary/run-commentary.test.ts` -- re-run the existing-row test without changing that return -- the Tuesday send still does not rewrite

**Acceptance Criteria:**
- Given this week's held note is completed, when the superuser clicks "Write the held note" and the new pass finishes, then Weekly Email shows the new sentences and the old ones are gone.
- Given that pass stops or throws, when the click returns, then Weekly Email still shows the previous sentences.
- Given the Tuesday digest runs while a completed note is still stored, when that send calls the runner, then the model is not called and the row is not replaced.
- Given this week's row is `STARTED`, when the button is clicked, then that row is not deleted and the model is not called.

## Implementation Notes

- `writeHeldCommentary` snapshots a `COMPLETED` or `STOPPED` row, deletes both statuses, then calls `runCommentary`. The snapshot is restored with its own status only when that call throws and leaves no row. A stored stop stays and returns `NOT_STORED`.
- The button refreshes on `NOT_STORED` so Weekly Email reloads. `heldCommentarySentences` hides a stopped run, so the section goes blank. A `NO_ACTIVE_WEEK` rejection still does not refresh.
- `runCommentary` is unchanged. Delete and restore are separate statements, so a crash between them can drop the snapshotted note.
- Review loop 1 reverted that implementation. The week has no row between the delete and the new insert, and the spec does not say what a crash or an overlapping Tuesday send should do in that gap.
- The choice is to keep the completed note until a finished pass replaces it. Do not delete that row first, and do not mark it `STARTED`.
- `replaceCompletedCommentary` runs the shared pass without mid-pass writes and updates the completed row only when that pass finishes. `writeHeldCommentary` calls it for a `COMPLETED` row and does not delete. A `STOPPED` row still goes through `runCommentary`. The default existing-row return is unchanged.

## Spec Change Log

### 2026-12-03

The empty-week gap is closed by keeping the completed row until the new pass is stored. A stop or a throw leaves it. The earlier delete-first rule, including restore-only-on-throw, no longer applies. KEEP: the Tuesday send still returns an existing row without a model call. KEEP: a `STARTED` row is not deleted.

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

### 2026-12-03 — Review pass 2

- `[low]` `[reject]` The older implementation notes still describe deleting a completed row. Those entries record the reverted pass. The frozen block and the later note keep the row, and the code follows that.
- `[low]` `[reject]` The Code Map line numbers are from before this edit. Updating them means editing this spec. The code calls `replaceCompletedCommentary` for a completed row and leaves `runCommentary`'s existing-row return in place.
- `[low]` `[reject]` Two overlapping replacement passes can both finish, and the later id update wins. One browser already ignores a second click while a write is in flight. The writer only passes an id it just read as `COMPLETED`, and a Tuesday send does not rewrite that row.
- `[false]` `[reject]` A pass that stops because spend reached the ceiling, with one or two confirmed lines, is a finished pass. The shared loop stores that the same way a first run does, and the spec says a finished pass replaces the note.
- `[false]` `[reject]` Each pass spends from zero, and only a finished pass writes `spendUsd`. That is the frozen rule, including a second click.
- `[false]` `[reject]` The replacement success test's `toHaveBeenCalledWith` reads `spendUsd` after the update mock copies it onto the row. The same test then requires `row.spendUsd.equals("0.002")`, which is the spend from two priced calls.
- `[low]` `[reject]` The button does not refresh on 409 or 500, so a stop leaves the sentences already on screen. Those are the previous sentences. A finished pass still refreshes.
- `[false]` `[reject]` With the hold on, the Tuesday send still drops commentary lines after `runCommentary` returns. The matrix requires that return to be the stored sentences and to skip the model. Both still happen.
- `[low]` `[reject]` Same overlapping-update claim as the id-only write. A second finished pass can replace the first. That needs two in-flight clicks, and the stored result is still a finished note.
- `[medium]` `[patch]` `replaceCompletedCommentary` calls `ensureLeaguePersons`, and no replacement test asserts that call. Deleting it would still pass the replacement tests, and scored picks with no league person would stay out of the pass.

## Design Notes

One row exists per league, season, and week. Leaving that row `COMPLETED` is what keeps the old note visible to the page and to the Tuesday send. The send's early return must stay. The new pass therefore cannot go through that return, and it cannot mark the row `STARTED`: `handleExisting` would turn that into "unfinished run" and drop the note. Writes from `finishStopped` and the mid-loop update hit the same row, so the pass keeps its sentences in memory and updates the row once, when the pass completes. `deferred-work.md` still owns the `STARTED` race.

## Verification

**Commands:**
- `npm test -- src/lib/commentary/write-held-commentary.test.ts src/lib/commentary/run-commentary.test.ts` -- expected: both pass, including a completed-row replacement that leaves the previous sentences on a stop or a throw, and the unchanged existing-row case
