---
title: 'Weekly commentary: stop unproductive passes and keep spend'
type: 'bugfix'
created: '2026-12-19'
status: 'done'
route: 'dispatch'
baseline_commit: 'd5dce33087bfc71a5b4f22ab83331653a5a53d25'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Week 15 spent $1.0136, confirmed nothing, and stored the quiet sentence with `stopReason` null. The loop retries until the ceiling, and replace/retry paths drop spend.

**Approach:** Stop after 3 no-progress model calls. Keep a zero-line finish `COMPLETED` with the quiet sentence and a quiet `stopReason`. Ceiling stays per pass. Stored spend is cumulative. Log each call.

## Boundaries & Constraints

**Always:**
- A pass is one `executeCommentaryPass`. Pass spend starts at 0. The league ceiling applies to that pass spend only. Each regenerate gets a fresh ceiling.
- A call that adds no confirmed line increments a streak; a call that adds a line resets it. At 3, end the pass. The 3-line cap and ceiling still end the pass.
- A first run with zero confirmed lines stores `COMPLETED`, `[QUIET_WEEK_SENTENCE]`, and: `quiet: model proposed nothing` when every call returned an empty list; `quiet: no line passed the checker after N passes, $X` on the no-progress stop; `quiet: ceiling reached after N passes, $X` when the ceiling ended the pass. N is that pass's model-call count. $X is that pass's estimated spend. A `COMPLETED` row with lines keeps `stopReason` null. If a zero-line pass hits 3 no-progress calls and the ceiling on the same last call, use the no-progress or empty-list reason, not the ceiling reason. A ceiling `$0` first run stores `quiet: ceiling reached after 0 passes, $0`.
- Digest and Tuesday mail show only stored sentences. The quiet reason is admin-only beside the quiet line.
- Stored `spendUsd` is cumulative. A finished replace adds pass spend. A stopped or errored replace adds pass spend and leaves status, sentences, and `stopReason` unchanged. A zero-line replace keeps existing confirmed sentences. If the kept sentences are the quiet sentence, store the new pass's quiet reason. Deleting a `STOPPED` row in `writeHeldCommentary` carries its `spendUsd` into the new row; the new pass ceiling still starts at 0.
- One `logEvent` per model call: 1-based call index, input/output tokens, estimated cost, lines proposed/kept/dropped, and Gateway cost when `providerMetadata.gateway.cost` is present. Domain `commentary`. No Prisma schema change.
- Tuesday still returns an existing row. Checker, prompt, quiet text, and ceiling value stay. `$X` is pass spend, not the cumulative total.

**Never:** Store a zero-line ceiling or no-progress finish as `STOPPED`. Make the ceiling a cumulative week budget. Show the quiet reason in the digest. Shrink the prompt, change checker rules, or add a spend column.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Three empty lists | First run, 3 calls return `[]`, under ceiling | Quiet sentence, `quiet: model proposed nothing` | Digest shows quiet sentence only |
| Three rejected lists | First run, 3 calls, checker keeps none | Quiet sentence, no-progress reason with N=3 | Same digest rule |
| Ceiling, zero lines | Pass spend reaches ceiling, zero confirmed, streak under 3 | Quiet sentence, ceiling quiet reason | Last call still checked |
| Ceiling `$0` | First run, ceiling `$0`, no model call | Quiet sentence, `quiet: ceiling reached after 0 passes, $0` | Digest shows quiet sentence only |
| No-progress and ceiling | Zero lines, 3rd no-progress call also reaches ceiling | Quiet sentence, no-progress or empty-list reason | Ceiling reason is not used |
| Progress then stall | One line kept, then 3 calls add none | That line, `stopReason` null | Do not pad |
| Replace with lines | `COMPLETED` row, new pass keeps lines | New sentences; spend = old + pass | `stopReason` null |
| Zero-line replace | `COMPLETED` row with lines, new pass keeps none | Keep old sentences and `stopReason`; add pass spend | Not the quiet sentence |
| Stopped replace | `COMPLETED` row, later call throws | Sentences unchanged; add pass spend; `NOT_STORED` | Status stays `COMPLETED` |
| Retry stopped | `STOPPED` row with spend, button pressed | New run; stored spend includes carried amount | Fresh ceiling |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/run-commentary.ts` — loop ~217–340 has no no-progress stop. Complete writes `stopReason: null` (~415–422). Replace ~428–469 overwrites spend and writes nothing on stop. Log `providerMetadata.gateway.cost`; ceiling still uses `addCallSpend`.
- `src/lib/commentary/write-held-commentary.ts` — deletes `STOPPED` (~77–79) without carrying spend. Replace success returns `stopReason: null` (~71).
- `src/lib/commentary/digest-sentences.ts` — leave `stopReason` out.
- `src/lib/logging/log-event.ts` — add `"commentary"` to `LogDomain`.
- `HeldCommentaryNote.tsx` and admin `page.tsx` (~110–121, ~228) — load and show `stopReason`.
- Tests: `run-commentary.test.ts`, `write-held-commentary.test.ts`, `HeldCommentaryNote.test.tsx`, `log-event.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- no-progress stop, quiet reasons, cumulative spend, per-call logs -- loop and stored row
- [x] `src/lib/commentary/write-held-commentary.ts` -- carry `STOPPED` spend; return stored `stopReason` -- retry accounting
- [x] `src/lib/logging/log-event.ts` -- add domain `commentary` -- typed logs
- [x] admin `page.tsx` and `HeldCommentaryNote.tsx` -- load and show quiet reason -- debug view
- [x] colocated tests in the Code Map -- I/O matrix, admin visibility, digest omits `stopReason`

**Acceptance Criteria:**
- Given a first run whose first list matches nothing and spend stays under the ceiling, when the second call keeps three lines, then the run asks again and stores those lines.
- Given debug on and a completed quiet row with a quiet `stopReason`, when Weekly Email renders, then the quiet sentence and that reason are visible, and the digest helper returns only the quiet sentence.
- Given `npm test`, when the suite runs, then Tuesday skip and hide-on-stop tests still pass.

## Implementation Notes

## Spec Change Log

## Review Triage Log

### 2026-12-19 — Review pass
- verdicts: 33 findings (blind 14, edge-case 15, verification-gap 4)
- findings:
  - `[false]` `[reject]` Blind: `after 1 passes` — frozen spec requires `after N passes`.
  - `[low]` `[reject]` Blind: HeldCommentaryNote prints any stopReason — COMPLETED rows with lines store `stopReason` null, so everyday debug view does not show a reason under proved lines.
  - `[low]` `[reject]` Blind: admin page passes stopReason whenever sentences exist — same as above; lined completed rows keep a null reason.
  - `[false]` `[reject]` Blind: digest test omits stopReason — `digestCommentarySentences` only reads `status` and `sentences`.
  - `[false]` `[reject]` Blind: Week 15 row not backfilled — intent does not rewrite existing quiet rows.
  - `[low]` `[reject]` Blind: thrown call logs `$0` — a throw returns no usage, so the estimate cannot be filled from the result.
  - `[false]` `[reject]` Blind: logs omit `nflSeasonYear` — `logEvent` has no season field.
  - `[false]` `[reject]` Blind: replace loads by id only — the only caller passes the league-week row id from `writeHeldCommentary`.
  - `[low]` `[reject]` Blind: persist throw logs kept 0 — persist after confirm is an abnormal stop; digest hides the row.
  - `[low]` `[reject]` Blind: cap-refused lines counted as dropped — log-only; stored sentences stay capped at 3.
  - `[low]` `[reject]` Blind: no mixed empty/rejected test — `everyCallEmpty` flips on the first non-empty list; the two pure cases are tested.
  - `[low]` `[reject]` Blind: log test checks only the first call — later calls still go through the same `logCommentaryCall`.
  - `[false]` `[reject]` Blind: quiet reason has no label — spec asks to show the quiet reason beside the quiet line.
  - `[low]` `[reject]` Blind: older quiet-finish test skips stopReason — the ceiling `$0` and ceiling-with-zero-lines tests assert the new reason.
  - `[medium]` `[defer]` Edge: overlapping replace last write wins — pre-existing completed-row race; this change adds spend to the same last-write path.
  - `[maybe-false]` `[defer]` Edge: row deleted during replace — would need a concurrent delete; if true, spend update throws. Unverified medium.
  - `[false]` `[reject]` Edge: replace on STARTED/STOPPED — `writeHeldCommentary` calls replace only for `COMPLETED`.
  - `[false]` `[reject]` Edge: runId from another league-week — caller uses the current week's row id.
  - `[medium]` `[defer]` Edge: week-view load throw before the model try — `loadCommentaryWeekView` sat outside the try before this change.
  - `[false]` `[reject]` Edge: logEvent throw aborts the pass — `logEvent` writes JSON to console and does not throw on the fields logged here.
  - `[false]` `[reject]` Edge: non-serializable gateway cost — Gateway documents `cost` as a decimal string; `JSON.stringify` handles string or number.
  - `[medium]` `[defer]` Edge: generateText hang — pre-existing unbounded model call.
  - `[false]` `[reject]` Edge: output without lines — `commentaryLineListSchema` requires `lines`.
  - `[medium]` `[defer]` Edge: crash during replace loses spend — replace still does not persist mid-pass, by the earlier regenerate rule.
  - `[medium]` `[defer]` Edge: replace throw becomes API 500 — `writeHeldCommentary` already let replace throws escape.
  - `[low]` `[reject]` Edge: stopReason under proved lines — same as the HeldCommentaryNote low reject.
  - `[low]` `[reject]` Edge: page passes stopReason for any held sentences — same.
  - `[false]` `[reject]` Edge: negative ceiling — ceiling `$0` is the specified no-call case; a negative ceiling is not in the product path.
  - `[false]` `[reject]` Edge: zero-line replace should write the quiet sentence — frozen spec keeps existing confirmed sentences.
  - `[medium]` `[patch]` Verification-gap: admin quiet-reason wiring is source-text only — page select/pass of `stopReason` is not executed by a test.
  - `[medium]` `[patch]` Verification-gap: retry carry is a mock-call check — writer tests never observe stored spend after retry.
  - `[medium]` `[patch]` Verification-gap: stopped/uncallable `runCommentary` with carried spend is unasserted.
  - `[medium]` `[patch]` Verification-gap: replace does not prove a fresh ceiling when prior spend already meets the ceiling.

## Verification

**Commands:**
- `npm test` -- expected: pass
