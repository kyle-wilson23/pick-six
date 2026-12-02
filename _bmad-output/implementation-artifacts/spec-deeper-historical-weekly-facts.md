---
title: 'Deeper historical weekly facts'
type: 'feature'
created: '2026-12-02'
status: 'draft'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The first production note said "Kyle Wilson won in 2026 week 6 playing for NE with 1 points." Members already see this season's winners on the results page. A sentence that only says who won or lost has no value.

**Approach:** Steer the weekly model toward historical patterns in the loaded book. The prompt names the digest season and the bar from the open questions. Every loaded row still goes to the model. A kept sentence is stored unchanged.

## Boundaries & Constraints

**Always:** Copy `personId`, `year`, `week`, `outcome`, `points`, and `team` from the rows, or drop the line. Send every loaded row. The digest week labels the run and does not shrink the history. Store a kept sentence verbatim. Stop at 3 lines or the league dollar ceiling. On a normal finish with nothing kept, store exactly `Quiet week. Nothing new for the record book.` Name only years present in the rows. The current season is the run's `nflSeasonYear`.

**Never:** A catalog of record types, or the app declaring a sentence a record. Rewriting a sentence, padding to 3, or a second run for the same league-week. Filtering the view to this week, adding model tools, or putting email or credentials in the prompt. Changing the digest layout, member pages, the import tool, the ceiling, or the on/off switch.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Full history | Any enabled run | Prompt includes every loaded row, the cell-copy rules, and the digest year and week | N/A |
| Cell mismatch | Cited outcome, points, or team differ from that person/year/week | Line dropped; sentence not rewritten | N/A |
| Nothing kept | Normal finish with zero kept lines | Stored sentence is the existing quiet line | N/A |
| Cap or ceiling | 3 lines kept, or spend at the ceiling | No further model call | N/A |

</frozen-after-approval>

## Open Questions

- Worthwhile line — Rows are person, year, week, win/loss/tie, points (0, 1, or 2), and team. Two points is a win against the jailed team. No spreads or game scores. Options: **Patterns and rarities** (the line names at least one year before the digest season; it is a cross-year pattern or a 2-point rarity in a past season; a one-result restatement is out; the digest season appears only as the latest point of a pattern that also names an earlier year) / **Past seasons only** (the digest season year appears in no line) / **Your list** (the interesting and boring cases you name are the bar).
- Enforcement — Options: **Drop and look again** (a miss is dropped; the next call in that run is told the kept and dropped sentences; nothing qualifying before the ceiling yields the quiet line; this can spend more of the weekly dollar) / **Prompt only** (the prompt asks for the bar; a boring line whose cells match can still be emailed).
- Unproved comparison — One cell is confirmed. "First 2-point week since 2018" is not checked; other years only have to exist in the rows. Options: **Trust the model** (claim only what the rows show; a wrong comparison can still be emailed when the cited cell is true) / **Prove the cited cells** (the line cites every cell the sentence uses, and a mismatch drops it; still no record catalog).

## Code Map

- `src/lib/commentary/run-commentary.ts` — `commentaryPrompt` (lines 47–53) only says to copy cells and use these rows, then dumps every row as JSON. The loop repeats that prompt and does not pass kept or dropped sentences back. Reuse the loop, ceiling, and quiet-line finish. Cap is 3.
- `src/lib/commentary/checker.ts` — `confirmCommentaryLines` matches one person/year/week, drops "league history" / "all-time", and ignores the digest. Reuse the cell match. Do not rewrite the sentence.
- `src/lib/commentary/week-view.ts` — `loadCommentaryWeekView` returns every live scored pick plus book rows for other years. Live rows win ties. Do not filter it.
- `src/lib/commentary/line-schema.ts` — one cell per line. Change only for prove-the-cited-cells.
- `src/lib/commentary/quiet-week.ts` — do not change the quiet sentence.
- `src/lib/commentary/run-commentary.test.ts` — locks the copy-cells lines, the full JSON dump, and rejects `/this week only/i`. Keep the full dump.
- `src/lib/commentary/checker.test.ts` — add cases only if misses are dropped.
- `_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md` — the app does not prove a record.

## Tasks & Acceptance

**Execution:**
- [ ] `src/lib/commentary/run-commentary.ts` -- Add the digest year, week, chosen bar, and natural points wording to `commentaryPrompt`. On drop-and-look-again, name kept and dropped sentences on the next call. Keep the cell-copy lines and the full row JSON.
- [ ] `src/lib/commentary/checker.ts` -- On the drop path, drop a miss without rewriting it.
- [ ] `src/lib/commentary/line-schema.ts` -- On prove-the-cited-cells, accept every cell the sentence uses. Otherwise leave it.
- [ ] `src/lib/commentary/run-commentary.test.ts` -- Cover the bar, the full dump, and a later call that names dropped sentences when that path is selected.
- [ ] `src/lib/commentary/checker.test.ts` -- Cover a dropped one-result restatement when the drop path is selected.

**Acceptance Criteria:**
- Given an enabled run, when the prompt is built, then it contains every loaded row, the cell-copy rules, the digest year and week, and the recorded bar.
- Given a normal finish with nothing kept, when the run completes, then the stored sentence is `Quiet week. Nothing new for the record book.`
- Given 3 kept lines or spend at the ceiling, when the loop checks, then it does not call the model again.
- Given a kept line, when it is stored, then the sentence is the model's words.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Design Notes

The production lines pass because the cited cell is true. Put the bar in `commentaryPrompt`. The digest year there is the run's `nflSeasonYear`.

On drop-and-look-again, name dropped sentences on the next call. An unchanged prompt would repeat the same wins until the ceiling, then store the quiet line.

## Verification

**Commands:**
- `npm test` -- expected: commentary tests pass, including the full history dump and the selected bar
