---
title: 'Past-season same-week commentary'
type: 'feature'
created: '2026-12-03'
status: 'done'
route: 'dispatch'
baseline_commit: '60eeedbb6ff802fd418d63537e2c4573913aa286'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/spec-deeper-historical-weekly-facts.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The note is still about the current season. A real run said Troy scored 2 on ARI in week 6 of 2026, that four players scored 2 on NYG in week 7 of 2026, and that Colin scored 2 on CLE in week 8 of 2024. The prompt allows the current season as the latest point of a pattern, and one sample is a 2026 comparison.

**Approach:** The current season is context, not a line. Lead with the digest week in earlier years: a pattern or a record. A lone one-person score in one week of one year stays rejected, including "scored N points on TEAM".

## Boundaries & Constraints

**Always:** The digest year is this run's `nflSeasonYear`. Drop a cited cell from that year, and drop a sentence that names it, even beside an earlier year. The prompt names that year and the digest week, forbids writing about that year, and its row JSON omits it. The checker still sees every loaded row. Prefer the digest week in earlier years. A past-season streak, season high or low, or other pattern may cite a different week. Store a kept sentence unchanged. One cited cell, copied or dropped. Stop at 3 or the ceiling. Nothing kept on a normal finish stores the quiet line.

**Never:** Do not filter `loadCommentaryWeekView`. Do not require the cited week to equal the digest week. Do not rewrite a sentence, pad to 3, or start a second run. No record catalog. No change to the quiet sentence, the line schema, the ceiling, the digest layout, or email.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Past pattern | Digest 2026 week 8. Sentence names 2022 and 2024 only. Cited cell is 2024 week 8 and matches. | Stored unchanged | N/A |
| Current-season score | "Troy Wefers scored 2 points on ARI in week 6 of 2026." Cell matches. | Dropped | N/A |
| Current-season pattern | "In week 7 of 2026, four players scored 2 points on NYG." Cell matches. | Dropped | N/A |
| Latest-year pattern | Sentence names an earlier year and the digest year. Cited cell matches. | Dropped | N/A |
| Cited digest year | Sentence does not name the year. Cited year is the digest year. Cell matches. | Dropped | N/A |
| Lone past score | "Colin Heritage-Green scored 2 points on CLE in week 8 of 2024." One year, one person. Cell matches. | Dropped | N/A |
| Past streak | Streak sentence names only an earlier year. Cited cell matches. | Stored unchanged | N/A |
| Mixed rows | Loaded rows include the digest year and an earlier year. | Prompt JSON has only the earlier year. It says not to write about the digest year and names the digest week. | N/A |
| Nothing kept | Normal finish. Every proposed line is dropped. | The quiet line | N/A |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/run-commentary.ts` — `VOICE_SAMPLES` (lines 47–52) ends on a 2026 comparison. `commentaryPrompt` (lines 64–92) allows the current season as the latest point of a pattern, then dumps every row. Keep the cell-copy rules, the loop, the ceiling, and the quiet-line finish. Omit digest-year rows from the prompt JSON only. Replace that sample and that allowance.
- `src/lib/commentary/checker.ts` — `confirmCommentaryLines` ignores `digest` (line 65). `sentenceDropped` (lines 32–39) does not know the digest year. `loneSingleResultTemplate` (lines 26–30) misses "scored N points on TEAM in week W of YEAR". Drop a digest-year citation and a sentence that names that year. Do not drop a past-season line only because its week differs.
- `src/lib/commentary/week-view.ts` — still returns every year. Do not change it.
- `src/lib/commentary/checker.test.ts` — flip the keeps that cite 2026 or name it: the second-year sentence, the 2026 streak, the 2024-and-2026 comparison, Alice's 2026 cell, and the quiet-line test that keeps "this year". Point the three-line cap and the pad test at an earlier year so a kept line remains.
- `src/lib/commentary/run-commentary.test.ts` — the shared `view` is the digest year. Store, retry, ceiling, throw, no-usage, and recovered-sentence tests expect those lines kept. Move kept rows to an earlier year. Assert the prompt JSON omits a digest-year row and drops the 2026 sample and the latest-point allowance. A 2019 run with a 2024 row stays a keep.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- Tell the model the digest year is off limits, omit that year from the prompt JSON, prefer the digest week in earlier years, and replace the 2026 sample.
- [x] `src/lib/commentary/checker.ts` -- Drop a digest-year citation, a sentence that names the digest year, and a lone "scored N points on TEAM in week W of YEAR".
- [x] `src/lib/commentary/checker.test.ts` -- Cover the matrix rows that the checker decides. Keep cell-mismatch, banned-phrase, unread-year, cap, and quiet-line coverage.
- [x] `src/lib/commentary/run-commentary.test.ts` -- Cover the prompt JSON, the retired sample, and a digest-year line that is not stored. Keep the spend, cap, and retry assertions on past-year rows.

**Acceptance Criteria:**
- Given rows from the digest year and an earlier year, when the prompt is built, then the JSON has only the earlier year, names the digest week, and does not allow the current season as a line.
- Given any matrix row, when the checker runs, then the result matches that row.
- Given a normal finish whose lines are all dropped, when the run completes, then the stored sentence is the quiet line.
- Given 3 kept lines or spend at the ceiling, when the loop checks, then it does not call the model again.

## Implementation Notes

- `commentaryPrompt` names the digest year and week, forbids writing about that year, prefers the digest week in earlier years, and omits digest-year rows from the row JSON. The 2026 comparison sample is replaced by the multi-year week-8 line. The latest-point allowance is gone. `loadCommentaryWeekView` is unchanged, and the checker still receives every loaded row.
- `confirmCommentaryLines` drops a cited digest year and a sentence that names that year. A lone "scored N points on TEAM in week W of YEAR" is dropped. A past-season line whose week differs from the digest week is kept. A kept sentence is stored unchanged.
- `npm test`: 168 files, 1106 tests passed.
- Review patches: a several-people scored line is kept, the old single-result tests cite a past year, and a two-year scored sentence is kept. `npm test`: 168 files, 1108 tests passed.

## Spec Change Log

## Review Triage Log

- `medium` — `SCORED_SINGLE_RESULT` matches "Four players scored 2 points on NYG in week 7 of 2024", so a several-people line is dropped. The prompt still asks for that pattern, and the spec limits the new drop to a lone one-person score.
- `low` — Other word orders of a one-person score ("in 2024 week 8", "week 8, 2024", "for CLE") are stored. The locked checker rule names one phrase, the Colin sentence, and closing every paraphrase adds a new catalog. Rejected.
- `false` — `WIDER_THAN_ONE_RESULT` skips the scored template when the sentence says only, highest, lowest, straight, or in a row. That exception is the existing definition of a wider claim, and the new drop was added inside it.
- `low` — "this year", "this season", and "current season" are stored on a past-year cell. The locked rule drops the digest year's digits and a cited cell from that year. A new phrase list is more than that correction. Rejected.
- `false` — A named year is checked against the league-wide year set, and a streak is kept from one matching cell. The spec requires one cited cell and does not have the app prove the rest of the sentence.
- `low` — An all-digest-year view prompts `[]`, and a digest-year line does not consume one of the three slots. Both follow the new skip and the existing quiet-line finish, which a dropped current-season line already exercises. Rejected.
- `low` — The code map still describes the pre-change prompt and checker. The fix is an edit to this spec. Rejected.
- `false` — `toContain(JSON.stringify(promptRows))` fails if the digest-year row is appended, because the closing bracket no longer matches. The cited-year drop without naming the year is the checker test "drops a cited digest-year cell when the sentence does not name the year".
- `low` — A lone score with the week and year before "scored" is stored. Same paraphrase gap as the other word orders. Rejected.
- `low` — A lone score that omits the word "point" is stored. Same paraphrase gap. Rejected.
- `low` — A comma between week and year in the scored phrase is stored. Same paraphrase gap. Rejected.
- `medium` — Same multi-person drop as the first row: "players" or "people" does not exempt the scored template.
- `low` — Same "this season" phrase gap as the fourth row. Rejected.
- `low` — A two-digit year is stored. Rows and the prompt use four-digit seasons, and treating `% 100` as a year would also catch points and weeks. Rejected.
- `low` — A multi-word team in the scored phrase is stored. Cited teams are abbreviations with no spaces. Rejected.
- `false` — Same wider-claim exception as the third row. A sentence that says "only" or "highest" is the record shape the prompt still asks for.
- `low` — Same single word-order limit as the second row. The matrix row is the Colin sentence, which the regex drops. Rejected.
- `low` — Same "current season" phrase on a past cell as the fourth row. Rejected.
- `medium` — The comma, tied, lost, and playing-for template tests still cite the digest year, so the new year skip drops them before `SINGLE_RESULT_TEMPLATE`. Narrowing that regex would leave those tests green, and a past-year "lost in 2024, week 3, playing for CIN" line would then be stored. Pre-verified.
- `medium` — Deleting the two-year escape in `loneSingleResultTemplate` still passes. The flipped 2026-and-2024 test is dropped by the digest-year name check, and the new keep sentences do not match the scored template. A two-year scored sentence would then be dropped. Pre-verified.

## Design Notes

A line that should survive, voice only, names not rows: "In week 8, Webster Steele scored 2 points on TB in 2022, 2023, and 2024." The lone score stays rejected when the verb is "scored" instead of "won".

## Verification

**Commands:**
- `npm test` -- expected: prompt and checker tests pass, including a dropped digest year and a kept past-season streak
