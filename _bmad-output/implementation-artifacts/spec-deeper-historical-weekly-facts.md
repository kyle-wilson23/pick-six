---
title: 'Deeper historical weekly facts'
type: 'feature'
created: '2026-12-02'
status: 'done'
route: 'dispatch'
baseline_commit: '1a2851841606ad59b4a0db1b4f2d3e7733d03c91'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The production note was three copies of one template: "Kyle Wilson won in 2026 week 6 playing for NE with 1 points." The aim is a specific pattern, years named, and three sentences with different shapes.

**Approach:** Teach that voice in the prompt, name the digest season, and name sentences already kept for this league. Drop a single-result template and ask again in the same run. Store a kept sentence unchanged. The app does not prove that a line is a record.

## Boundaries & Constraints

**Always:** Copy `personId`, `year`, `week`, `outcome`, `points`, and `team` from the rows, or drop the line. Send every loaded row. Store a kept sentence verbatim. Stop at 3 lines or the league dollar ceiling. On a normal finish with nothing kept, store exactly `Quiet week. Nothing new for the record book.` The current season is the run's `nflSeasonYear`. Name only years present in the rows. Write "1 point" or "2 points." The three kept sentences use different shapes. Samples are voice only. On a later call, name this run's kept and dropped sentences. Earlier kept sentences for this league are already said.

A worthwhile line is one of: a streak with its weeks; a season point total that is the high or the low in the loaded years; several people scoring 2 on the same team in one week; the same person, team, and week across named years; who has the most 2-point weeks; a year with no 2-point week, beside the other years' counts; a bad season of real picks; a repeated team-and-week with mixed results; this season only as the latest point of a pattern that names an earlier year. A week with no team can be included when its count is stated.

**Never:** The template "X won in YEAR week N playing for TEAM with P points," or three sentences that share a shape. A catalog of record types, or the app declaring a sentence a record. "The only" and "the highest" stay the model's reading of the rows. Rewriting a sentence, padding to 3, or a second run for the same league-week. Filtering the view to this week, model tools, or email in the prompt. Changes to the digest layout, member pages, the import tool, the ceiling, or the on/off switch.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Full history | Any enabled run | Prompt has every row, the cell-copy rules, the digest year and week, gold samples, and the rejected template | N/A |
| Already said | Earlier runs kept sentences | Those sentences are in the prompt as already said | N/A |
| Template line | The production sentence, cell matches | Dropped; the next call is told | N/A |
| Streak line | Streak sentence, cited cell matches | Stored unchanged | N/A |
| Cell mismatch | Outcome, points, or team differ | Dropped; not rewritten | N/A |
| Nothing kept | Normal finish, zero kept | The existing quiet line | N/A |
| Cap or ceiling | 3 kept, or spend at the ceiling | No further model call | N/A |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/run-commentary.ts` — `commentaryPrompt` (lines 47–53) only says to copy cells, then dumps every row. The loop does not pass kept, dropped, or earlier sentences. Reuse the loop, ceiling, and quiet-line finish. Load earlier `CommentaryRun.sentences` for the league here.
- `src/lib/commentary/checker.ts` — `confirmCommentaryLines` matches one cell and drops "league history" / "all-time". Add the template drop in `sentenceDropped`. Do not rewrite.
- `src/lib/commentary/week-view.ts` — full history. Do not filter it.
- `src/lib/commentary/line-schema.ts` — one cell per line. Leave it.
- `src/lib/commentary/quiet-week.ts` — do not change the quiet sentence or treat it as a prior fact.
- `src/lib/commentary/run-commentary.test.ts` — keep the full JSON dump and the ban on `/this week only/i`.
- `src/lib/commentary/checker.test.ts` — template drop and an unchanged streak sentence.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- Add the digest year and week, the worthwhile kinds, varied shapes, point wording, the samples below, the rejected template, prior sentences, and this run's kept and dropped sentences. Keep the cell-copy lines and the full row JSON.
- [x] `src/lib/commentary/checker.ts` -- Drop a single-result template. Keep a matching streak sentence unchanged.
- [x] `src/lib/commentary/run-commentary.test.ts` -- Cover samples, the full dump, prior sentences, and a later call that names a dropped template.
- [x] `src/lib/commentary/checker.test.ts` -- Cover the production template drop and a kept streak sentence.

**Acceptance Criteria:**
- Given an enabled run, when the prompt is built, then it contains every loaded row, the digest year and week, gold samples, the rejected template, and earlier kept sentences named as already said.
- Given the production template and a matching cell, when the checker runs, then it is dropped.
- Given a streak sentence whose cited cell matches, when the checker runs, then it is kept unchanged.
- Given a normal zero, when the run completes, then the stored sentence is the quiet line.
- Given 3 kept lines or spend at the ceiling, when the loop checks, then it does not call the model again.

## Implementation Notes

- `commentaryPrompt` names the digest season and week, the worthwhile kinds, four voice samples, the rejected single-result line, earlier kept sentences, and this run's kept and dropped sentences. The full row JSON and the cell-copy rules stay.
- `sentenceDropped` drops `won` or `lost` in `YEAR week N playing for TEAM with P points`, and the `on TEAM for P point` form. A streak sentence that does not use that phrase is kept unchanged.
- Different sentence shapes are a prompt instruction. The checker does not compare the three sentences with each other.
- `npm test`: 168 files, 1099 tests passed after review patches.
- Review patches: a single-result template is dropped only when it is the whole claim; completed runs alone count as already said; an already-said sentence is not stored again; the row JSON is labeled.

## Spec Change Log

## Review Triage Log

- `medium` — `checker.ts` template regex is an unanchored substring, so a longer pattern sentence that contains the phrase is dropped, and a comma form of the production sentence is kept. Both outcomes match the regex as written.
- `false` — A grammatical "1 point" template is dropped on purpose. The next prompt names that drop, so the claim that the model repeats it until the ceiling is not what the loop does.
- `low` — The checker does not compare sentence shapes, so three paraphrases can be stored. The prompt already asks for different shapes. A shape classifier is more than a direct correction, and the production template itself is dropped. Rejected.
- `false` — "Write 1 point or 2 points" sits beside samples that say "18 points" and "2-point". The line is the plural rule. It does not forbid the samples.
- `low` — The row JSON is the last block, after the samples, with "Use only these rows" much earlier. A model can treat the samples as rows.
- `false` — League-wide samples still require one cited cell. That is the one-cell schema this change leaves in place. A matching cell stores the sentence.
- `medium` — `earlierKeptSentences` loads every other run, including STOPPED, and a repeated already-said sentence is stored again when the model emits it.
- `low` — A valid line past the checker's third keep is labeled dropped. The loop stops once three are confirmed, so a later call does not see that label in the ordinary case. The fix needs a second pass over the checker. Rejected.
- `medium` — Voice samples state fixed 2026 week-11 events in every week. The prompt says the names are not rows and does not say to skip the events.
- `false` — The stale Code Map is a spec edit. Rejected.
- `low` — A one-week tie in the same template is kept. `tied` is absent from the regex. Book rows in this league have no ties, and the fix is one alternation.
- `medium` — STOPPED and STARTED runs are named as already said. An abnormal stop omits the digest section, so those sentences were not said.
- `false` — `alreadySaid` is loaded once per run. Another week finishing inside this loop is not a path this function opens.
- `medium` — A sentence already kept for the league is stored again when a later week repeats it. Nothing filters `alreadySaid` before `confirmed.push`.
- `low` — A sentence already in `confirmed` can also be appended to `dropped` when a later reply fails the cell check. The next prompt then lists it under both headings.
- `low` — A valid line after the checker's cap of three is pushed onto `dropped`. Same narrow case as the cap finding above. Rejected.
- `low` — `namedSentences` does not collapse newlines, so a newline inside a model sentence splits the next prompt section.
- `patch` — Verification gap, pre-verified: no test shows a sentence leaving the dropped list after a later call keeps it. Deleting the splice still passes the suite.
- `patch` — Verification gap, pre-verified: the already-said assertion is `toContain`, so the same sentence twice still passes.
- `patch` — Verification gap, pre-verified: season and week are only asserted as the literals 2026 and 4.
- `defer` — Verification gap, pre-verified: league and order are asserted on the mock call, and this suite never runs the query.
- `low` — Other finding, same shape gap as above. Rejected.

## Design Notes

Samples, labeled as voice so the names are not treated as rows:

- Troy Wefers won 16 weeks in a row to open 2024, weeks 1 through 16. Week 1 was a 2-point win on NE. He finished with 18 points, the highest total in 2021–2025.
- In 2022 week 10, four players scored 2 points on WAS. That is the only week in 2021–2025 with four 2-point results.
- Webster Steele picked TB in week 13 in 2022, 2023, and 2024, and won each time.
- Through week 11 of 2026 the league already has six 2-point results. 2025 had none in 18 weeks.

Rejected: "Webster Steele won in 2024 week 13 on TB for 1 point." That cell is worthwhile inside the three-year pattern. Name a drop on the next call, or the same template repeats until the ceiling.

## Verification

**Commands:**
- `npm test` -- expected: prompt and checker tests pass, including the full dump, the template drop, and a kept streak
