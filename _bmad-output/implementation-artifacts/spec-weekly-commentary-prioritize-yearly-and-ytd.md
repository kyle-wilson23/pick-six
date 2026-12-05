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

### 2026-12-05 — Review pass
- verdicts: 16 findings — high 0, medium 0, low 4, false 12, maybe-false 0
- findings:
  - `[false]` `[reject]` A year-to-date line can fold in a later week of the digest season — The prompt names the digest season through that week and tells the model to copy one row inside that span. A later week is outside those words. The checker still confirms one cell and does not read the topic.
  - `[low]` `[reject]` At week 1, year-to-date is one week and the prompt also forbids a lone week — carried. The prompt states both contract sentences and adds no week-1 exception. They only meet at week 1, and an exception would be a new branch.
  - `[false]` `[reject]` A comparison written as "previous years" is dropped unless it uses four-digit years — `previous years` does not match the checker's singular `previous year` drop. The prompt does not ask for "last year" or "previous year." The store test keeps a comparison that names 2026 and 2022.
  - `[false]` `[reject]` "Only after those" waits for both lead kinds, including when one kind is missing — The same prompt sentence says "either kind." Nothing in the runner waits for both. A missing kind is not a gate.
  - `[low]` `[reject]` The new tests only run 2026 week 4, and the fixtures do not prove a multi-week span — The run passes `digest.year` and `digest.week`. The matrix's prompt case is 2026 week 4. The contract forbids proving the span, and the comparison cites the 2026 week 4 cell.
  - `[false]` `[reject]` A "four wins" line can put the win count in `points` and be dropped, and a comparison has no cited row — The prompt says to copy `outcome` and `points` from one row, and the older copy-cells sentence is still there. A substituted `points` value fails the existing cell match, which is the check working.
  - `[false]` `[reject]` A later model call cannot place its lead line first — carried. Confirmed sentences stay in model order, including lines appended by a later call. The contract forbids reordering by topic.
  - `[low]` `[reject]` The code map still describes the old prompt — carried. Refreshing it would edit this spec. The map is not what the runner sends.
  - `[low]` `[reject]` Digest week 1 makes the required year-to-date line the forbidden lone week — carried. Same week-1 wording as the prompt finding above. `commentaryPrompt` states both rules and does not add an exemption.
  - `[false]` `[reject]` Later weeks of the digest year stay available for a year-to-date fact — Same window as the first finding. "Through week N" and "one row inside the span" are the bound. The view is still the full history, and the checker does not filter it.
  - `[false]` `[reject]` A comparison that says "previous year" and cites no four-digit year is dropped — That drop is the existing year check. The new instruction says "previous years," which that check does not discard, and it does not tell the model to omit the years.
  - `[false]` `[reject]` Another model call appends a lead fact after lines already stored — carried. The loop appends checker-valid sentences. The contract forbids sorting them by topic.
  - `[false]` `[reject]` The stored note does not enforce yearly or year-to-date lines first — The request says the model prioritizes. The prompt tells it to list those lines first. The store test locks the matrix rule that a checker-valid lone week stays in the order the model emitted.
  - `[false]` `[reject]` The prompt forbids a lone week, then the store test keeps one — "Do not write" is the instruction. The matrix says a lone week the model still emits is stored unchanged.
  - `[false]` `[reject]` The rows still do not supply a verified range or year-to-date fact — The request is about which statements the model prefers. It does not ask for a new aggregate in the view. One cited cell remains the line the checker confirms.
  - `[false]` `[reject]` "Past" includes any other year in the rows, and week 1 states both rules — Current is the digest year and week. The other bucket is every other year in the rows, so the model does not guess from the highest year. Week 1 is the same pair of sentences, with no added branch.

## Auto Run Result

Status: done
Blocking condition: none

The commentary prompt now names the digest season and week. It asks for a past-year range or a year-to-date fact first, allows one person's single week compared with previous years only after that, and says not to write a lone week. A checker-valid sentence is still stored as the model wrote it.

Files changed:
- `src/lib/commentary/run-commentary.ts` — prompt names the digest season and states the priority order.
- `src/lib/commentary/run-commentary.test.ts` — locks that prompt order and stores a range, a comparison, and a lone week unchanged.
- `_bmad-output/implementation-artifacts/spec-weekly-commentary-prioritize-yearly-and-ytd.md` — spec for this change.

Review findings breakdown: patches applied 0. Items deferred 0. Rejected findings:
- false — later weeks are outside "through week N" and "one row inside the span."
- low — week 1 states both contract sentences and adds no exception.
- false — "previous years" is not the checker's singular drop.
- false — "either kind" does not wait for both kinds.
- low — the matrix case is 2026 week 4, and the span is not proved.
- false — points and outcome are still copied from one row.
- false — later calls append; the contract does not reorder.
- low — the code map is this spec, not the prompt the runner sends.
- low — same week-1 wording on the edge pass.
- false — same year-to-date window as the first finding.
- false — "previous year" without digits is the existing drop.
- false — same append-only loop on the edge pass.
- false — the model is what the request told to prioritize.
- false — a lone week the model still emits is stored.
- false — the request does not add an aggregate row.
- false — current is the digest season; the other years are the rest of the rows.

Follow-up review recommendation: false. Patched counts this pass: high 0, medium 0, low 0.

Verification: `npm test` passed, 169 files, 1145 tests. `src/lib/commentary/run-commentary.test.ts` passed in that run (21 tests), including the prompt-order test and the store test for a past-year range, a single-week comparison, and a lone week.

Residual risk: the checker still confirms one cell and does not prove a range or a year-to-date total. A model that ignores the new instructions can still store a lone week first. At week 1, a year-to-date fact is one week, and the prompt also says not to write a lone week.

## Design Notes

The adopted architecture says the model chooses the facts and the app only re-reads the cited cell. It does not prove a record or decide which fact is most impactful. A range or year-to-date sentence can therefore be encouraged and still cite one row inside the span. "Current" is the digest year through the digest week, not the highest year in the rows, because the view includes every live season.

## Verification

**Commands:**
- `npm test` -- expected: pass, including `src/lib/commentary/run-commentary.test.ts`
