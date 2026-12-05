---
title: 'Weekly commentary prefers yearly and year-to-date lines'
type: 'feature'
created: '2026-12-05'
status: 'done'
baseline_revision: '404e6e048aa52dc27d14ddf92280f42fe62ad096'
baseline_commit: '404e6e048aa52dc27d14ddf92280f42fe62ad096'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The commentary prompt treats every row the same, so the model is as likely to write about one week as about a longer fact. The note should lead with a past-year range or a current year-to-date fact.

**Approach:** Tell the model that order, and name the digest season so "current" and "past" are fixed. Keep one cited cell per line. Do not rank or drop sentences in the checker.

## Boundaries & Constraints

**Always:** The prompt names the digest season year and week. First priority, either kind, and listed first: a past year (any other year in the rows) with an interesting fact about a range of weeks in that one year, or a year-to-date record, stat, or fact for the digest season through that week. A range is more than one week and may be that whole past season. Lesser, and only after those: one person's single week compared with previous years. The prompt says not to write a line that is only one week and has no such comparison. A range or year-to-date line still copies `personId`, `year`, `week`, `outcome`, `points`, and `team` from one row inside the span. The casual voice, the row label, "Use only these rows.", and the copy-cells rules stay. A checker-valid sentence is stored as written.

**Never:** Do not drop, reorder, or rewrite a stored sentence because of its topic. Do not change the line schema, the checker, the quiet-week sentence, spend, the ceiling, or who can run commentary. Do not precompute a stat menu or prove that a span's numbers are true. Do not add `lastName`, email, or user id to the payload.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Prompt for a digest week | Run year 2026, week 4, rows for 2026 and earlier years | Prompt includes 2026 and 4. It asks for a past-year range or a 2026 year-to-date fact first, then allows a single-week comparison to previous years, and says not to write a lone week. Copy-cells, "Use only these rows.", and the casual voice stay. | No error expected |
| Past-year range line | Checker-valid sentence about a range in 2022, cells copied from one 2022 row | That sentence is stored unchanged. | No error expected |
| Single-week comparison | Checker-valid sentence comparing one week with previous years, years named | That sentence is stored unchanged. Lower rank does not drop it. | No error expected |
| Lone week anyway | Checker-valid sentence about one week only | That sentence is stored unchanged. | No error expected |

</intent-contract>

## Code Map

- `src/lib/commentary/run-commentary.ts` -- `commentaryPrompt` (lines 47–53) is the only model prompt. It receives rows and does not name the digest. `generateText` (lines 161–165) sends it as `prompt`. `RunKey` (lines 23–27) has `nflSeasonYear` and `weekNumber`. The loop keeps the first checker-valid sentences, so model order is the priority order.
- `src/lib/commentary/week-view.ts` -- `loadCommentaryWeekView` (lines 46–51) loads every live year and the book. The digest year and week do not filter the rows and are not a field on `CommentaryWeekViewRow` (lines 29–37).
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` (lines 43–67) keeps a sentence when one person-year-week cell matches. It does not read the sentence's topic. Leave it.
- `src/lib/commentary/line-schema.ts` -- `commentaryLineSchema` (lines 4–12) is one week per line. Leave it.
- `src/lib/commentary/run-commentary.test.ts` -- asserts prompt text on the mocked `generateText` call (lines 216–225). `YEAR` is 2026 and `WEEK` is 4 (lines 62–63).
- `src/lib/commentary/write-held-commentary.ts` -- calls `runCommentary` (line 59), so the held note uses the same prompt.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/run-commentary.ts` -- Pass the digest year and week into `commentaryPrompt`. Add the priority rules from the contract. Keep the casual-voice sentence, the copy-cells sentence, and "Use only these rows." -- The rows do not mark which season is current, and the checker must stay topic-blind.
- [x] `src/lib/commentary/run-commentary.test.ts` -- Assert the prompt names 2026 and week 4, asks for a past-year range or a year-to-date fact first, allows a single-week comparison to previous years only after that, and says not to write a lone week. Assert the three matrix sentences are stored unchanged when their cells match. -- The prompt is what the runner sends, and the store path must not rank it.

**Acceptance Criteria:**
- Given a commentary run for a season year and week, when the prompt is built, then it names that year and week and states the priority order in the contract, and it still requires copied cells and only the given rows.
- Given a checker-valid past-year range line, a single-week comparison, or a lone-week line, when the run stores it, then the stored sentence is the model's sentence.

## Spec Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 9 findings — high 0, medium 0, low 4, false 5, maybe-false 0
- findings:
  - `[false]` `[reject]` A later season in the rows is called a past year — The contract defines a past year as any other year in the rows. The prompt copies that definition. The digest year is what "current" means, including when a higher year is present.
  - `[low]` `[reject]` Week 1 year-to-date is one week, and the prompt also forbids a lone week — The prompt asks for a year-to-date fact through the digest week and then forbids a lone week with no comparison. Those are the contract's two sentences. They only rub at week 1. A week-1 exception would be a new branch the contract does not state.
  - `[false]` `[reject]` "One row inside the span" can cite a later week or another year — The prompt tells the model to copy one row inside the span. The checker still matches that one cell and does not read the topic. The contract forbids proving the span and forbids changing the checker.
  - `[false]` `[reject]` The comparison fixture claims a 2022 week 4 win while the 2022 row is week 3, and the prompt does not require four-digit years — The stored comparison cites the 2026 week 4 cell and names 2026 and 2022, both on the view. The contract stores that sentence and does not require the other week to exist. "previous years" does not match the checker's singular "previous year" drop, so the prompt's own phrase is not discarded.
  - `[false]` `[reject]` "Listed first" fails on a later model call, and the prompt test would accept a hardcoded 2026 week 4 — Stored lines stay in model order. The contract forbids reordering by topic, including when a later call appends. The prompt test runs the matrix's 2026 week 4 through `runCommentary` and checks `digest.year` and `digest.week` in the prompt the runner sends.
  - `[false]` `[reject]` "Only after those" demands both lead kinds, and the range fixture is a single 2022 week — The same sentence says "either kind" and then a past-year range or a year-to-date fact. "Only after those" is the contract's lesser-line rule. The store test does not prove the span, which the contract forbids.
  - `[low]` `[reject]` The spec code map still cites the old prompt lines — The map is this spec. This pass does not edit the spec to refresh line numbers.
  - `[low]` `[reject]` Digest week 1 makes the required year-to-date line the forbidden lone week — Same week-1 wording as the prompt finding above. `commentaryPrompt` states both contract rules and does not add a week-1 exemption.
  - `[low]` `[reject]` With no digest-year row, a year-to-date line is dropped or cites another year — A past-year range is still the other first priority. A sentence that names a year not on the view is dropped by the existing checker. Skipping the year-to-date request would be a new branch.

## Design Notes

The adopted architecture says the model chooses the facts and the app only re-reads the cited cell. It does not prove a record or decide which fact is most impactful. A range or year-to-date sentence can therefore be encouraged and still cite one row inside the span. "Current" is the digest year through the digest week, not the highest year in the rows, because the view includes every live season.

## Verification

**Commands:**
- `npm test` -- expected: pass, including `src/lib/commentary/run-commentary.test.ts`
