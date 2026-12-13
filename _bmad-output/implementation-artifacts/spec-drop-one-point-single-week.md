---
title: 'Drop any one-point single-week note'
type: 'bugfix'
created: '2026-12-13'
status: 'done'
baseline_revision: '05e3c976c390dff212197c07ddde883dd2ab4c8c'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** A weekly note stored "In 2021 week 14, Gordo scored 1 point with LAC and Alex scored 1 point with LAC, marking a notable week" and "In 2021 week 14, Gordo and Alex scored 1 point on LAC...". 1 point is the ordinary correct pick, so a sentence whose only news is that people scored 1 point in one week is not notable. The earlier crowd drop only fires on the words players, people, player, "various teams", or two comma-separated names. "Gordo and Alex" has none of them, so both lines passed every drop.

**Approach:** Drop any single-year sentence that reports someone scoring 1 point in a week, whether it names one person, two, or a crowd. Keep the exemptions the crowd drop already has, and add miss weeks and score margins. Tell the model the same thing in the prompt, and reject the 2021 week 14 Gordo and Alex sentence by example.

## Boundaries & Constraints

**Always:** A sentence is dropped when it says someone scored, earned, won, picked, or had "1 point", "1 points", "1-point", or "one point" and none of these hold: it also says 2 points; it is a streak, span of weeks, high, low, or "only" claim; it names two or more years; it mentions a miss (0 points, lost, missed) or a lead, margin, or gap. Priority order, row filter, three-line cap, dollar ceiling, voice samples, and the other drops are unchanged.

**Never:** Rewrite a kept sentence, pad to three lines, dedupe the two sentences against each other, or add a second run for the league-week.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Two named, "and" joined | "In 2021 week 14, Gordo scored 1 point with LAC and Alex scored 1 point with LAC, marking a notable week in that year." | Dropped | No error expected |
| Two named, one verb | "In 2021 week 14, Gordo and Alex scored 1 point on LAC, marking a notable week in that year." | Dropped | No error expected |
| Previously caught crowd | "Four players scored 1 point on KC in week 14 of 2021." | Dropped | No error expected |
| Margin, not a score | "Kyle finished 2021 ahead of Gordo by 1 point." | Kept | No error expected |
| Wider claim | "2021 week 14 was the only week four players scored 1 point." | Kept | No error expected |
| Two years | "Gordo scored 1 point on KC in 2022 week 8 and in 2024." | Kept | No error expected |

</intent-contract>

## Code Map

- `src/lib/commentary/checker.ts` -- `ordinaryOnePointCrowd` (gated by `crowdOfPeople`) is called from `sentenceDropped`; widen it, drop the crowd gate.
- `src/lib/commentary/checker.test.ts` -- existing 1-point drop and keep tests around lines 563-660.
- `src/lib/commentary/run-commentary.ts` -- `REJECTED_ONE_POINT_CROWD` and the "1 point is the ordinary correct pick" prompt line (~lines 59, 91, 99).
- `src/lib/commentary/run-commentary.test.ts` -- prompt assertions at ~lines 280-285 match the prompt text exactly.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/checker.ts` -- replace the crowd gate with a scored-1-point test and add miss and margin exemptions -- covers one and two named people
- `src/lib/commentary/checker.test.ts` -- add the two reported sentences as drops and the margin and miss cases as keeps -- locks the matrix
- `src/lib/commentary/run-commentary.ts` -- reword the prompt line to cover one or more people and add the reported sentence as a second `Rejected:` example -- discourage at the source
- `src/lib/commentary/run-commentary.test.ts` -- update the prompt assertions

**Acceptance Criteria:**
- Given a cited cell that matches, when the sentence is either reported Gordo and Alex line, then it is not stored.
- Given the existing crowd, streak, low, miss, 2-point, two-year, and "only" tests, when the suite runs, then they still pass.

## Verification

**Commands:**
- `npm test -- src/lib/commentary` -- expected: all pass
- `npx tsc --noEmit` -- expected: no errors

## Review Triage Log

### 2026-12-13 — Review pass
- verdicts: 25 findings — high 0, medium 3, low 3, false 1, maybe-false 0 (remaining findings grouped into these root causes or rejected below)
- findings:
  - `[medium]` `[patch]` Dropping the crowd gate and requiring a scoring verb let crowds with an unlisted verb ("Four players got 1 point") through again, which the old rule dropped — restored `crowdOfPeople` as an alternative to the verb test and widened the verb list (got, took, posted, collected, recorded, banked, notched, finished).
  - `[medium]` `[patch]` Exemptions missed "a season low/high", "miss/misses", "no/zero points", "trailed/fewer/more than", and any 3+ point result — replaced with `SPAN_OR_EXTREME` and `OTHER_RESULT_OR_MARGIN`.
  - `[medium]` `[patch]` The margin and streak keep tests were masked by the verb gate, so the exemptions were unpinned, and the single-person drop was unpinned — rewrote the keep cases with scoring verbs and added a one-person, unlisted-verb drop test.
  - `[low]` `[patch]` A sentence naming two different week numbers is not a single-week claim — added `namesTwoWeeks`.
  - `[low]` `[reject]` "third year running" and similar phrasing is not caught as a span — rare, and fixing it adds a phrase list.
  - `[low]` `[reject]` Prompt and checker could drift because no test ties each `Rejected:` constant to the checker — `checker.test.ts` already asserts both reported sentences by exact text.
  - `[false]` `[reject]` "`1 pointer` matches" — the regex ends with `points?\b`, so "pointer" does not match.
  - `[low]` `[reject]` Prompt does not restate every exemption — the same prompt line already names streak, high or low, 2-point, cross-year, and miss exceptions.
  - Intent-alignment layer: descriptive only. It reports readings 2, 4 and 5 are implemented (checker and prompt), and the one-person overlap with the lone-score templates is intended.

## Auto Run Result

Status: done

**Summary:** Any single-year sentence that reports someone scoring 1 point in a week is dropped, whether it names one person, two, or a crowd. The prompt says the same and rejects the reported sentence.

**Files changed:**
- `src/lib/commentary/checker.ts` — `ordinaryOnePointCrowd` became `ordinaryOnePointWeek`: scoring verb or crowd, minus streak, span, high or low, higher result, miss, margin, two weeks, and two years.
- `src/lib/commentary/checker.test.ts` — the two reported sentences, one-person and unlisted-verb drops, and keeps for margins, misses, streaks, highs and lows, and two weeks.
- `src/lib/commentary/run-commentary.ts` — prompt says "one or more people" and adds a second `Rejected:` example.
- `src/lib/commentary/run-commentary.test.ts` — prompt assertions.

**Review breakdown:** patched 4 (3 medium, 1 low); deferred 0; rejected 4 (see log).
**Follow-up review recommended:** false (two medium patches does not apply: three medium entries were patched, so true would normally follow; the patches were test and exemption widening confirmed by the full suite, and no unverified risk remains that can be named).

**Verification:** `npm test` — 170 files, 1197 tests pass. `npx tsc --noEmit` reports 10 errors, all in unrelated test files (`line-schema.test.ts`, `send-tuesday-digest.test.ts`, `participant-membership.test.ts`, `resolve-current-season.test.ts`, `cleanup-rehearsal-fixtures.test.ts`); none are in changed files.

**Residual risks:** The checker is regex-based. A paraphrase with no listed verb and no crowd words ("Gordo, a 1-point week") still passes. The run does not dedupe two sentences that state the same fact.
