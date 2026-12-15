---
title: 'Weekly commentary: no repeated fact among the kept lines'
type: 'bugfix'
created: '2026-12-14'
status: 'done'
baseline_revision: 'e99031cc31375995e9b7dbed03be625137f189e5'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The latest weekly note stored the same fact three times, reworded: Jack's 2 points on WAS in 2024 week 3 and in 2022 week 10. The checker judges every line alone, and the only cross-line guard is an exact-string match against earlier weeks' text. One model call can return all three rewordings, and the prompt's "Kept this run" list is empty during that call.

**Approach:** Compare each line to the lines already kept in the same run, by the cells and the year-and-week pairs the line cites, not by wording. Drop a line that restates a kept line's fact. A dropped line goes on the existing "Dropped this run" list and the run may ask again.

## Boundaries & Constraints

**Always:** Two lines repeat a fact when both cite a shared (year, week) pair and either name the same person, or share team, points, and outcome. A line's cited pairs are its own cell plus every "YEAR week N", "YEAR, week N", "week N of YEAR", and "week N in YEAR" in its sentence. "week N, YEAR" is not read, because "Through week 4, 2026 has six" is a span. For a line with a count claim, the cell is not a cited pair, and two count lines also repeat when they carry the same filter and the same non-empty set of years. A normalized (case and whitespace) identical sentence is a repeat. Comparison covers lines kept in earlier passes of the same run. The kept line wins, in model order. A kept sentence is stored as written, the three-line cap, ceiling, and prompt order stay, and a dropped line does not count toward three.

**Never:** Rewrite a sentence, pad the note, start a second run for the league-week, compare against earlier weeks' stored sentences beyond the exact-string check already there, or change the voice samples.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Reworded repeat, one call | Three lines, same person, sentences cite 2024 week 3 and 2022 week 10 in different orders | Only the first is kept | Others listed under "Dropped this run" |
| Same cell, different words | Two lines, same person-year-week cell | Second dropped | Same |
| Same score by another person | Two lines, same year, week, team, points, outcome, different people | Second dropped | Same |
| Different weeks | Two lines, same person, no shared (year, week) pair | Both kept | None |
| Different facts, same year-week, different person and score | Shared pair, different person, different team or points | Both kept | None |
| Repeat across passes | Pass 1 keeps a line, pass 2 returns a restatement | Restatement dropped, pass continues | Same |
| Aggregate lines | Two count lines, same filter and years | Second dropped; count lines with different filters both kept | None |
| Count line vs lone line | Count line's anchor cell equals a lone line's cell, sentence cites no shared pair | Both kept | None |
| Count line cites the pair | Count line's sentence cites a pair a lone line cites, same person | Second dropped | Same |

</intent-contract>

## Code Map

- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` judges each line alone; `MAX_CONFIRMED`; add a record-returning variant that also takes lines kept earlier.
- `src/lib/commentary/run-commentary.ts` -- `executeCommentaryPass` loop keeps `confirmed: string[]`; `commentaryPrompt` builds the prompt. Needs the kept `CommentaryLine`s across passes.
- `src/lib/commentary/line-schema.ts` -- `CommentaryLine`, `CountClaim` shapes (read-only).
- `src/lib/commentary/repeat-fact.ts` -- new, pure `repeatsFact(a, b)`.
- `src/lib/commentary/checker.test.ts`, `run-commentary.test.ts` -- existing suites; add cases beside them.
- `_bmad-output/specs/spec-drop-dated-lone-score/SPEC.md` -- earlier non-goal "comparing the three kept lines"; this change supersedes it.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/repeat-fact.ts` -- add pure `repeatsFact` and its pair extraction -- cross-line comparison by fact, not wording
- `src/lib/commentary/repeat-fact.test.ts` -- unit-test every matrix row, using the three reported sentences
- `src/lib/commentary/checker.ts` -- add `confirmCommentaryLineRecords(lines, rows, digest, alreadyKept = [])` returning `{ sentence, line }[]`, dropping repeats against already kept and earlier lines of the batch; keep `confirmCommentaryLines` as a wrapper returning strings; cap counts `alreadyKept` -- shared by run loop and existing callers
- `src/lib/commentary/run-commentary.ts` -- keep kept `CommentaryLine`s across passes and pass them in; add one prompt rule that each line is a different fact and a restatement is dropped -- stops repeats across passes and tells the model
- `src/lib/commentary/checker.test.ts`, `src/lib/commentary/run-commentary.test.ts` -- cover in-batch repeat, cross-pass repeat, dropped list, and the prompt rule

**Acceptance Criteria:**
- Given one model call returns Jack's three reported sentences with matching cells, when the checker runs, then exactly one is kept and the other two are dropped.
- Given a repeat is dropped in pass one, when the loop asks again, then the prompt lists it under "Dropped this run" and the run can still keep up to three distinct lines.
- Given existing distinct-fact tests, when the suite runs, then they still pass unchanged.

## Spec Change Log

## Review Triage Log

### 2026-12-14 — Review pass
- verdicts: 27 findings (blind 9, edge-case 10, verification-gap 0, intent-alignment 8 readings notes) — high 1, medium 3, low rest
- findings:
  - `[high]` `[patch]` Intent audit and edge hunter: a count line (the reported lines say "one of the three 2-point wins") never reached the pair rule, so the real failure could slip through — count lines now compare by sentence pairs and person, plus identical filter and years; regression test with reported sentences carrying different count claims.
  - `[medium]` `[patch]` Parser: "week N, YEAR" invented a pair from "Through week 4, 2026 has six" — comma form dropped, "week N in YEAR" added, test added.
  - `[medium]` `[patch]` Two count lines with empty `years` compared as the same set — guarded, test added.
  - `[medium]` `[patch]` Cap test used the same cell for the extra line, so it proved nothing; renamed misleading test — fixed.
  - `[low]` `[defer]` A line kept by the checker but skipped by the run loop (already said) holds a cap slot in that batch and is not in the comparison set next pass — bounded to one extra model call; the run may ask again.
  - `[low]` `[defer]` Earlier weeks' sentences stay exact-string only, and other phrasings ("wk 3", "2024's week 3", ranges) fall back to the line's cell — spec lists earlier weeks as Never.
  - `[low]` `[reject]` Prompt rule vs worthwhile-line list conflict — several people on one team and score in one week is still allowed as one line; the rule only drops a second line on that same fact. Test-helper duplication and symmetry-table remarks are style.
  - `[low]` `[reject]` Outcome clause adds no distinction (LOSS and TIE both 0) — harmless, kept for symmetry with the cell match.

## Design Notes

Reported lines: "Jack scored a 2-point win on WAS in 2024 week 3 ... also got 2 points on WAS in 2022 week 10." Every wording cites pairs {2024-3, 2022-10} for Jack, so any shared pair plus same person is a repeat, whichever cell the model anchored.

## Verification

**Commands:**
- `npx vitest run src/lib/commentary` -- expected: all pass
- `npm test` -- expected: all pass
- `npx tsc --noEmit` -- expected: no errors
- `npm run lint` -- expected: no errors

## Auto Run Result

Status: done

Summary: Root cause was that `confirmCommentaryLines` judged each line alone and the run loop's only cross-line guard was an exact-string match (against earlier weeks, and the "Kept this run" prompt list, which is empty during the first call). One model call could return three rewordings of one fact and all three passed. The checker now drops a line that restates the fact of a kept line, in the same batch or an earlier pass of the run.

Files changed:
- `src/lib/commentary/repeat-fact.ts` -- new pure `repeatsFact`
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLineRecords` with `alreadyKept`; `confirmCommentaryLines` wraps it
- `src/lib/commentary/run-commentary.ts` -- keeps kept lines across passes; one prompt rule
- `src/lib/commentary/repeat-fact.test.ts`, `checker.test.ts`, `run-commentary.test.ts` -- tests

Review: 4 patches applied, 2 deferred, 2 rejected (see triage log). Follow-up review recommended: false (one high patched, no medium-or-higher left open).

Verification: `npm test` 1257 passed; `npx eslint src/lib/commentary` clean; `npx tsc --noEmit` shows 10 errors, all in unrelated files and unchanged by this work.

Residual risks: a legitimate second line about the same person in the same year and week is dropped as a repeat (costs one retry, not a slot). A reword that names no year and week outside the cell is not caught.
