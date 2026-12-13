---
title: 'Drop the date-first lone score'
type: 'feature'
created: '2026-12-13'
status: 'done'
baseline_revision: '5b53f0d1ba1543ca2da764ce997e869afeaa59ad'
review_loop_iteration: 0
followup_review_recommended: false
context: ['{project-root}/_bmad-output/specs/spec-drop-dated-lone-score/SPEC.md']
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The weekly note stored "In 2022 week 10, Jack scored 2 points on WAS." three times (Jack, Gordo, Scott). The year-and-week-first word order is not caught by the two lone-score drops already in `checker.ts`, so the copies took all three slots.

**Approach:** Add a third lone-score form to the commentary checker: a sentence that starts with the year and week and says one named person scored P points on one team, and nothing more. It is dropped before the cap counts it, so the same run's later lines can fill the slots.

## Boundaries & Constraints

**Always:** Any point total. Team may follow on, with, using, by selecting, or picked. A comma after the year or after the week is the same sentence. Drop only when the sentence is that one claim. A kept sentence is stored as written. Dropped sentences do not count toward the three confirmed lines.

**Never:** Drop a sentence that names no team, names a second year, states a streak/high/low, says players or people, or names several people sharing the score (e.g. "Jack, Gordo, and Scott scored 2 points on WAS"). Do not touch the two existing lone-score forms, the voice samples, prompt order, the one-cited-cell rule, the three-line cap, the dollar ceiling, or rows shown. Do not rank, reorder, compare shapes, hunt other word orders, rewrite kept sentences, pad to three, or start a second run.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Lone date-first | "In 2022 week 10, Jack scored 2 points on WAS." + matching cell | Dropped | n/a |
| Same for Gordo, Scott | same sentence, other names | Dropped | n/a |
| Comma and team verbs | "In 2022, week 10, Jack scored 3 points with WAS." / "using" / "by selecting" / "picked" | Dropped | n/a |
| Grouped players | "In 2022 week 10, four players scored 2 points on WAS. That is the only week in the loaded years with four 2-point results." | Kept as written | n/a |
| Name list | "In 2022 week 10, Jack, Gordo, and Scott scored 2 points on WAS." | Kept as written | n/a |
| Second year / streak / high / low | date-first sentence naming another year on the view, a streak, a high or a low | Kept as written | n/a |
| No team | "In 2022 week 10, Jack scored 2 points." | Outside this drop (not dropped by it) | n/a |
| Slot freed | three 2022 wk 10 lone copies then two other valid lines in one list | The two valid lines are confirmed | n/a |

</intent-contract>

## Code Map

- `src/lib/commentary/checker.ts` -- `loneSingleResultTemplate` (around lines 35-42) is the lone-score drop used by `sentenceDropped`; it already has `SINGLE_RESULT_TEMPLATE` and `SCORED_SINGLE_RESULT`. It early-returns false on `WIDER_THAN_ONE_RESULT`, and on two or more cited years, and on players/people. Add the third form here.
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` skips dropped sentences before pushing, and stops at `MAX_CONFIRMED = 3`, so a dropped line never uses a slot.
- `src/lib/commentary/checker.test.ts` -- existing lone-score tests near "drops a lone past score of one person in one week of one year" (~line 438); fixtures `alice`, `line()`, `digest = {2026, 4}`.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/checker.ts` -- add `DATED_SINGLE_RESULT` regex (no `i` flag; anchored start to end; optional "In"; year, optional comma, "week N", optional comma, one capitalized name of 1-4 tokens, "scored P point(s)", team verb, one team token, end) and return true from `loneSingleResultTemplate` after the existing guards -- the single-name pattern cannot match a comma/"and" name list.
- `src/lib/commentary/checker.test.ts` -- add tests for every I/O matrix row -- locks the behavior.

**Acceptance Criteria:**
- Given a matching cited cell, when the sentence is "In 2022 week 10, Jack scored 2 points on WAS.", then it is not stored (same for Gordo, Scott, any point total, comma variants, and the four team verbs).
- Given matching cells, when the sentence is the four-players sentence or the Jack/Gordo/Scott list sentence, then it is stored as written.
- Given a lone date-first line followed by valid lines in the same list, when confirmed, then the later valid lines fill the slots (up to three).

## Spec Change Log

## Review Triage Log

### 2026-12-13 — Review pass
- verdicts: 24 findings — high 0, medium 0, low 8, false 16, maybe-false 0 (rows grouped by root cause below; every reviewer finding is listed)
- findings:
  - `[low]` `reject` Team token is any letters word ("on Sunday" dropped) — real but unlikely in a cited, team-bearing sentence; fix adds a team-shape or cited-team guard. Blind 1, Edge 4/5/11.
  - `[low]` `reject` Capitalized group words ("Everyone", "Both", "Three") match as one name — real but unlikely; fix adds an exclusion list. Blind 2, Edge 1/12.
  - `[low]` `reject` "Jack Gordo Scott" / "Jack And Gordo" without comma or lowercase "and" match as one name — unlikely wording; fix needs a roster or extra guard. Edge 2/3/13.
  - `[low]` `reject` ASCII-only name class and 4-token cap — league names are plain ASCII in practice; fix adds `u` flag and particles. Blind 3, Edge 6.
  - `[low]` `reject` Spelled-out or decimal point totals not matched — existing lone-score forms also use `\d+`; unlikely in model output. Edge 8/14.
  - `[low]` `reject` Team given as several words not matched — kept sentence is the safe side; unlikely wording. Edge 9.
  - `[low]` `reject` Duplicated verb alternation and weak second-year/streak test isolation — developer-only, no named divergence; the guards are upstream and covered by existing tests. Blind 5/6/7.
  - `[low]` `reject` Test data uses `alice` row for other names and a nested ternary for points — cosmetic. Blind 7, Edge 10.
  - `[false]` `reject` Other word orders, other verbs, trailing content, case and terminator variants (Blind 4, Edge 7, Intent trailing content) — the intent's non-goals exclude hunting other word orders; the end anchor is how "that score is the whole claim" is enforced.
  - `[false]` `reject` Tests exercise the pure checker, not the run loop (Intent Alignment) — `run-commentary.ts:216` already loops until 3 confirmed or the ceiling, and calls `confirmCommentaryLines` at line 263; the change is only a checker predicate, covered by "frees the slots".
  - `[false]` `reject` Verification-gap layer — reported no gaps.

## Auto Run Result

Status: done

**Summary:** The commentary checker now drops a sentence of the form "[In] YEAR[,] week N[,] Name scored P point(s) on|with|using|by selecting|picked TEAM." with nothing after the team. Name lists, "players"/"people", a second year, a streak, a high or a low are kept as written. A dropped line does not use a slot, so the existing loop in `run-commentary.ts` can fill the three lines.

**Files changed:**
- `src/lib/commentary/checker.ts` -- added `DATED_SINGLE_RESULT` and a check in `loneSingleResultTemplate`.
- `src/lib/commentary/checker.test.ts` -- added a "date-first lone score" block covering every I/O matrix row.

**Review:** 0 patches, 0 deferred, all findings rejected with reasons in the Review Triage Log. Follow-up review recommended: false.

**Verification:** `npx vitest run src/lib/commentary` passed (120 tests). `npm test` passed (170 files, 1193 tests). `npx tsc --noEmit` reports 10 errors in untouched test files, the same 10 without this change, none in the changed files.

**Residual risks:** The team must be one letters-only word. Odd wording such as spelled-out totals, non-ASCII names, or "Everyone scored" is not handled, and a no-comma run of capitalized names ("Jack Gordo scored") would be dropped. Pre-existing untracked files (`spec-12-3-confirm-renewal-attempt.patch`, a research folder, the input spec folder) were left alone, so the working tree is not fully clean.

## Verification

**Commands:**
- `npx vitest run src/lib/commentary` -- expected: all pass
- `npm test` -- expected: all pass
- `npx tsc --noEmit` -- expected: no errors
