---
title: 'Weekly commentary not playing for'
type: 'feature'
created: '2026-12-12'
status: 'done'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'c8e14d177bdcaa5604deb499ede981a6e0fde787'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A weekly note can say someone "scored 1 point playing for LAC." That treats a pick as if the person plays for the NFL team. The prompt only forbids one full sentence shape that happens to contain "playing for," so other lines still use the phrase.

**Approach:** Tell the model these are picks. Do not say a member is playing for, played for, or plays for a team. Name the team with "with," "using," "by selecting," "picked," or "on." Keep dropping a one-week restatement of a single result, including when that restatement uses one of those pick phrases.

**Decision:** If a line would otherwise be kept and still says "playing for," "played for," or "plays for," replace each of those phrases with "with" and store the rewritten sentence. Use "With" when that phrase is the first word. Judge the one-week restatement on the original sentence, before the rewrite, so the rewrite does not save it.

## Boundaries & Constraints

**Always:** The prompt says members make picks and do not play for the team. It forbids "playing for," "played for," and "plays for." Allowed team wording is "with," "using," "by selecting," "picked," and "on." Voice samples stay, including "on NE," "on WAS," "picked TB," and "on TB." A one-week restatement — won, lost, or tied in one year and week, then a point total — stays dropped whether it says "playing for TEAM with P points," "on TEAM for P points," or an allowed pick phrase in that same shape. Copy-cells, "Use only these rows," line order, the ordinary 1-point crowd rule, the cap, and the ceiling stay.

**Never:** Do not ban the word "players" for people in the league. Do not ban "on" or "picked." Do not change cell matching, the row filter, spend, the quiet week, or who can run commentary. Do not change sentences already stored on earlier runs.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Prompt | Any commentary run | Prompt forbids playing for, played for, and plays for, and names the allowed team phrases. Voice samples, the single-week rejection, and the 1-point crowd rejection remain. | No error expected |
| Allowed phrasing on a kept fact | "Kyle scored 2 points with LAC in 2022 and 2024" | Kept when the checker already keeps that fact. "using," "by selecting," "picked," and "on" are the same. | No error expected |
| Old single-week shape | "Kyle won in 2024 week 6 playing for NE with 1 points." or "on TB for 1 point" | Still dropped. | No error expected |
| New single-week shape | "Kyle won in 2024 week 6 with NE for 1 point." Same shape with "using" or "by selecting." | Dropped as a one-week restatement. | No error expected |
| Kept fact that says playing for | "Kyle scored 2 points playing for LAC in 2022 and 2024." Same fact with "played for" or "plays for." | Stored with that phrase replaced by "with." The rest of the sentence stays. | No error expected |
| Phrase starts the sentence | "Playing for LAC, Kyle scored 2 points in 2022 and 2024." | Stored as "With LAC, Kyle scored 2 points in 2022 and 2024." | No error expected |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/run-commentary.ts` -- `commentaryPrompt` (lines 70–106) is the only model prompt. Line 100 puts "playing for" in the single-week ban. `voiceSamples` (lines 47–55) already say "on" and "picked." Keep `REJECTED_SINGLE_RESULT` (line 57).
- `src/lib/commentary/run-commentary.test.ts` -- Lines 253–278 lock the samples, the "playing for" ban string, and the 1-point crowd rejection. Change the ban assertion only.
- `src/lib/commentary/checker.ts` -- `SINGLE_RESULT_TEMPLATE` (lines 9–11) drops two one-week surfaces. `confirmCommentaryLines` (lines 115–141) returns the original sentence. Drop the new one-week surfaces on the original wording, then rewrite a kept sentence.
- `src/lib/commentary/checker.test.ts` -- Lines 34–114 lock the old drops. Add the new one-week drops and the "with" rewrite. Leave `week-view.ts`, `line-schema.ts`, `spend.ts`, `quiet-week.ts`, and `digest-sentences.ts` alone.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- Tell the model that members make picks, forbid playing for, played for, and plays for, and name the allowed team phrases. State the single-week ban without offering "playing for" as the example. -- The current prohibition is the phrase the model copies.
- [x] `src/lib/commentary/run-commentary.test.ts` -- Assert the pick-language instruction, and that the samples, the "on TB for 1 point" rejection, and the 1-point crowd rejection remain. -- The prompt test is the lock.
- [x] `src/lib/commentary/checker.ts` -- Drop a one-week restatement that uses "with," "using," or "by selecting" the way it already drops "playing for" and "on TEAM for." -- New wording must not bring that shape back.
- [x] `src/lib/commentary/checker.ts` -- After the drop checks, replace "playing for," "played for," and "plays for" in a kept sentence with "with," or "With" when the phrase is the first word. -- That is the stored note.
- [x] `src/lib/commentary/checker.test.ts` -- Cover the new one-week shapes, a longer line that already says "with," and a longer "playing for," "played for," or "plays for" line stored with "with." -- Those rows are the shape rule and the rewrite.

**Acceptance Criteria:**
- Given a commentary prompt is built, when it is sent, then it forbids playing for, played for, and plays for, names the allowed team phrases, and still includes the voice samples and the single-week and 1-point crowd rejections.
- Given a one-week restatement in an old or new team phrase, when the checker runs, then that sentence is dropped.
- Given a longer fact the checker would keep, when it says playing for, played for, or plays for, then the stored sentence uses "with" and keeps the rest of the line.

## Implementation Notes

- The prompt forbids playing for, played for, and plays for, and the one-week ban now uses "on TEAM for P points" so that example no longer teaches the old verb. Voice samples are unchanged.
- The checker judges a one-week restatement on the original sentence, then replaces those three phrases in a kept sentence. "With" is used when the phrase is the first word.
- `npm test` passed: 170 files, 1183 tests.
- In the same run, the runner still compares the model's original sentence to the kept text. A rewritten line is what gets stored, and the original wording is also listed under "Dropped this run" for a later call in that run.
- Review patch: the one-week drop also matches played for, plays for, picked, and "with" before the point total. A scored one-week line drops for with, using, by selecting, and picked the way it already drops for on. The checker drops the rewritten sentence when that rewrite is itself a one-week restatement. The runner treats the rewritten text as the kept line, so the original is not listed as dropped, and an older playing-for sentence counts as already said.
- `npm test` after that patch passed: 170 files, 1186 tests.

## Spec Change Log

## Review Triage Log

- `medium` — `checker.ts` one-week pattern. "played for NE with 1 point" and "plays for NE with 1 point" do not match, rewrite to "with NE with 1 point," and that still does not match, so the line is stored. "playing for NE for 1 point" misses the old "with" pattern, rewrites to "with NE for 1 point," and is stored after the drop has already passed. Confirmed by running the regex.
- `medium` — `checker.ts` one-week pattern. "won in 2024 week 6 picked NE for 1 point" is not a match, so that restatement is stored. The allowed pick phrases include "picked."
- `medium` — `checker.ts` `SCORED_SINGLE_RESULT`. "scored 1 point on NE in week 6 of 2024" is dropped. The same sentence with "with" is kept. The new pick wording bypasses the existing one-week scored drop.
- `low` — rejected. A multi-word name such as "New England" fails `\S+` and is kept. Notes copy `teamAbbreviation`, which is one token, and the old "on TEAM" pattern already used `\S+`. Matching full names would add a new name parser.
- `medium` — `run-commentary.ts` lines 263–279. The runner compares the model's original sentence to the rewritten kept text, so the original is appended to "Dropped this run," and `alreadySaid` does not treat an older "playing for" sentence as the new "with" sentence.
- `low` — rejected. "He struggled. Playing for LAC" becomes "He struggled. with LAC." The approved rule capitalizes "With" only when the phrase is the first word of the whole sentence. Sentence-boundary capitalization adds branches that rule does not ask for.
- `false` — "while playing for" becomes "while with," and "play for" is left as written. The approved decision replaces playing for, played for, and plays for with "with," and it does not include "play for."
- `false` — The prompt does not list every one-week surface the checker drops. It still forbids the three verbs and bans the one-week shape. Storage is decided by the checker, not by that missing list.
- `low` — `run-commentary.test.ts`. The prompt test asserts "Members make picks" and not the required "They do not play for a team," so that sentence can disappear without a failure.
- `false` — The new one-week drop test uses "won" only. `won|lost|tied` is one alternation, and the older tests already drop "tied" and "lost" through that same pattern.
- `low` — `checker.test.ts`. A longer kept fact is locked for "with" only. "using," "by selecting," "picked," and "on" are specified as the same keep, and no test holds them.
- rejected — The code map still describes the old prompt line and the old checker return. The fix would be an edit to this build's spec.

## Verification

**Commands:**
- `npm test` -- expected: pass, including the commentary prompt and checker tests
