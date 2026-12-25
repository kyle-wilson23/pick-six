---
title: 'Widen ordinary one-point drop filters'
type: 'bugfix'
created: '2026-12-25'
status: 'blocked'
baseline_revision: 'dd44c125d645edb0d81c19aa5e8585668321b25c'
baseline_commit: 'dd44c125d645edb0d81c19aa5e8585668321b25c'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** Week 15 and week 16 stored "Gordo went 1 point" lines and called those weeks notable. The ordinary 1-point drop still requires a listed scoring verb or crowd words, so "went" passed. `mentionsOrdinaryPoint` also misses hyphenated "one-point", so a 1-point win written that way never reaches the drop.

**Approach:** Keep every existing 1-point drop, verb, crowd word, and exemption. Add the missing verbs and 1-point spellings, and add a second drop: a single-year, single-week sentence whose news is an ordinary 1-point result is dropped even when the verb is unlisted. Tell the prompt the same, reject the stored "went 1 point" sentences, and keep the eval grader on the same rule.

## Boundaries & Constraints

**Always:** Existing drops stay. Add `went`, `goes`, and `going` to the scoring-verb list. Treat `1 point`, `1 points`, `1-point`, `1-points`, `one point`, `one points`, `one-point`, and `one-points` as ordinary 1-point mentions. A single-year sentence that mentions one of those, names at most one week, and is not a streak, span, high, low, "only", miss, margin, lead, gap, or a sentence that also names a 2-point or higher result, is dropped. Keep the current margin, streak, miss, two-week, two-year, wider-claim, and mixed 2-point keep cases. Mirror the checker rule in `evals/commentary/assertions.ts`. One cited cell, rewrite of playing-for, three-line cap, ceiling, ranking, and lone 2-point drops stay as they are.

**Never:** Replace or narrow an existing drop. Drop a 1-point margin such as "Kyle won 2021 by 1 point over Gordo." Rewrite a kept sentence, pad to three lines, rank topics, or change the lone 2-point score templates.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Week 16 stored line | "In 2021 week 16, Gordo went 1 point with the team KC, marking a notable week in that year." + matching 1-point cell | Dropped | No error expected |
| Week 15 stored line | "In week 15 of 2021, Gordo went 1 point with the team MIA, marking a notable week in that year." + matching 1-point cell | Dropped | No error expected |
| Hyphenated win | "Gordo had a one-point win with KC in 2021 week 16." | Dropped | No error expected |
| Unlisted verb, no crowd words | "Gordo logged 1 point with KC in 2021 week 16." | Dropped | No error expected |
| Existing scored drop | "In 2021 week 14, Gordo scored 1 point with LAC, marking a notable week in that year." | Dropped | No error expected |
| Margin | "Kyle won 2021 by 1 point over Gordo." | Kept | No error expected |
| Two years | "Gordo scored 1 point on KC in 2022 week 8 and in 2024." | Kept | No error expected |
| Mixed 2-point crowd | "Four players scored 2 points on KC, and one player scored 1 point, in week 14 of 2021." | Kept | No error expected |

</intent-contract>

## Code Map

- `src/lib/commentary/checker.ts` -- `mentionsOrdinaryPoint` (~56) misses `one-point`. `SCORED_ONE_POINT` (~61) omits `went`/`goes`/`going`. `ordinaryOnePointWeek` (~88) returns false when neither a listed verb nor `crowdOfPeople` matches, which is why the week 15/16 lines stored. `sentenceDropped` (~111) already calls `ordinaryOnePointWeek`. Keep `OTHER_RESULT_OR_MARGIN`, `SPAN_OR_EXTREME`, `WIDER_THAN_ONE_RESULT`, `namesTwoWeeks`, and the two-year exemption.
- `src/lib/commentary/checker.test.ts` -- 1-point drop/keep block ~568-758. Add the matrix sentences beside those tests. Existing keep tests must still pass.
- `src/lib/commentary/run-commentary.ts` -- prompt line ~176 says "scored 1 point"; rejected examples ~128-134. Add the week 16 `went` sentence as a `Rejected:` example and say a 1-point win in any of those spellings is not a fact.
- `src/lib/commentary/run-commentary.test.ts` -- prompt assertions ~294-303 must match the new prompt text and rejected example.
- `evals/commentary/assertions.ts` -- duplicates the checker 1-point helpers ~78-111. Keep that copy in lockstep so `gradeCommentaryNote` fails the stored week 16 line.
- `evals/commentary/cases/ordinary-one-point.ts` -- current golden fail case is the 2021 week 14 crowd sentence. Add a second case file for the week 16 `went` sentence; `load-cases.ts` picks up any new `cases/*.ts` file.
- `evals/commentary/assertions.test.ts` and `evals/commentary/load-cases.test.ts` -- fail-case lists; add the new case name if those lists are explicit.
- Read-only: lone 2-point templates in `checker.ts` ~35-53; ranking is prompt-only.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/checker.ts` -- widen `mentionsOrdinaryPoint`, add `went`/`goes`/`going` to `SCORED_ONE_POINT`, and drop an ordinary 1-point mention even without a listed verb, keeping every current exemption -- closes the stored paraphrase without removing old filters
- `src/lib/commentary/checker.test.ts` -- assert every I/O matrix row -- locks the new drops and the old keeps
- `src/lib/commentary/run-commentary.ts` -- update the 1-point prompt line and add the week 16 rejected example -- discourage the stored wording at the source
- `src/lib/commentary/run-commentary.test.ts` -- assert the new prompt line and rejected example -- keep the prompt test exact
- `evals/commentary/assertions.ts` -- copy the widened 1-point rule -- stored-note grading must fail the week 16 line
- `evals/commentary/cases/ordinary-one-point-went.ts` -- golden fail case for the week 16 sentence -- production failure enters the golden set
- `evals/commentary/assertions.test.ts` -- include the new fail case if the list is explicit -- unit-grade the new case
- `evals/commentary/load-cases.test.ts` -- include the new case name if the list is explicit -- loader coverage

**Acceptance Criteria:**
- Given a matching 1-point cell, when the stored week 15 or week 16 "went 1 point" sentence is confirmed, then it is not kept.
- Given the existing crowd, scored, margin, streak, low, miss, 2-point, two-year, and "only" tests, when the suite runs, then they still pass.
- Given the stored week 16 note text, when `gradeCommentaryNote` scores it, then the grade fails as `ordinary-one-point`.

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm test` -- expected: all pass
- `npm run eval:commentary:fixture` -- expected: all golden cases pass
- `npm run eval:commentary` -- expected: live golden-set eval completes; commentary change requires this run

## Auto Run Result

Status: blocked
Blocking condition: implementation verification failed

The ordinary 1-point drop was widened in the working tree. `npm test` passed (177 files, 1305 tests). `npm run eval:commentary:fixture` passed (15 cases). `npm run eval:commentary` failed: local env has no commentary gateway keys, and a production env pull did not yield a usable `openai/gpt-4.1-mini` live-eval configuration. Live model eval could not complete.
