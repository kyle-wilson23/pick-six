---
title: 'Quantified commentary lines with recomputed counts'
type: 'feature'
created: '2026-12-14'
status: 'done'
baseline_commit: 'f4bbd6ec5665a00fe3ae8372def44ad60a8584cf'
route: 'dispatch'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A league commissioner finds the Tuesday lines vague. "Matching a high score on that team and week" and "notable 2-point result" carry no number, and nothing says how this year's won 2-pointers compare with earlier years. The checker re-reads one cell only, so a count the model writes would go out unverified.

**Approach:** A line may carry a count claim: one filter (person, outcome, points, team, week range) and a count for each named year. The app recounts over the loaded book and drops the line on any mismatch. The model still chooses and writes every line. No catalog, no precomputed menu, no rewrite.

## Boundaries & Constraints

**Always:** A claim has one filter shared by every named year, so years compare like for like. Filter fields that are null do not restrict. A count is the number of rows in that year matching the filter. Every claimed year is on the loaded view and appears once. Every claimed year appears in the sentence, and every claimed count appears in it as digits, a number word through twenty, or "no"/"none" for 0. A claim that names the digest year needs `weekTo` set and no later than the digest week, and counts that year only through `weekTo`. A line with `count: null` keeps today's one-cell check and all current sentence drops. A claim line still cites one cell that must match, and the existing sentence drops still apply. Store a kept sentence unchanged.

**Never:** No change to the 3-line cap, the ceiling, the quiet line, the digest layout, the stored run shape, member pages, or the one-run-per-week rule. No record-type catalog, no stats menu in the prompt, no app-written number, no rewrite. The app does not judge a line a record or most impactful. A lone current-season single-result line stays dropped. Do not edit `ARCHITECTURE-SPINE.md`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Same-week count | WIN, 2 points, NE, week 6 to 6, years 2022:1, 2023:0; both match | Stored unchanged | N/A |
| Year pace | WIN, 2 points, weeks 1 to 4, 2026:6, 2025:3; sentence names both years and both counts | Stored unchanged | N/A |
| Wrong count | Claimed 4, rows give 3 | Dropped | Not rewritten |
| Digest year, open range | Claim names 2026, `weekTo` null or after digest week | Dropped | N/A |
| Count not in sentence | Claim says 6, sentence says 7 | Dropped | N/A |
| Year missing from sentence or view | Claim year absent from sentence or from rows | Dropped | N/A |
| Zero | Claim count 0 for a loaded year, sentence says "no" or "none" | Stored | N/A |
| No claim | `count: null`, cell matches | Today's behavior | N/A |
| Empty or duplicate years | `years` empty, or one year twice | Dropped | N/A |

</frozen-after-approval>

## Code Map

- `src/lib/commentary/line-schema.ts` -- add required nullable `count` to the line. Every property stays required for AI Gateway structured output. `line-schema.test.ts` asserts the exact key list.
- `src/lib/commentary/count-claim.ts` -- new. Exports `confirmCountClaim(claim, sentence, rows, digest)`. Pure.
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` (end of file) calls it after the cell match and `sentenceDropped`. Reuse `yearsOnViewThroughDigest`. Do not touch the drop rules.
- `src/lib/commentary/run-commentary.ts` -- `commentaryPrompt` (lines 73-111): add the claim rules and one sample. Keep the cell-copy rules and the full row JSON. The loop is unchanged.
- `src/lib/commentary/week-view.ts` -- unchanged. Rows already omit nothing. The claim code skips digest-year rows after `weekTo`.
- Tests: `checker.test.ts` helper `line()` needs `count: null`. `run-commentary.test.ts` asserts prompt text on the mock call.

## Tasks & Acceptance

**Execution:**
- [x] `src/lib/commentary/line-schema.ts` -- add `countClaimSchema` and `count: countClaimSchema.nullable()` -- the model returns the claim with the line
- [x] `src/lib/commentary/count-claim.ts` -- recount the filter per named year and run the sentence consistency checks -- one pure function the checker calls
- [x] `src/lib/commentary/checker.ts` -- drop a line whose claim fails -- the app proves counts
- [x] `src/lib/commentary/run-commentary.ts` -- tell the model to attach a claim whenever the sentence states a count or rank, share one filter across years, and give the sample -- the prompt is the only way the model learns the shape
- [x] `src/lib/commentary/count-claim.test.ts`, `checker.test.ts`, `line-schema.test.ts`, `run-commentary.test.ts` -- cover every matrix row and the prompt text

**Acceptance Criteria:**
- Given a line whose claim recounts to the stated counts, when the checker runs, then the sentence is stored unchanged.
- Given any matrix row marked Dropped, when the checker runs, then no sentence is stored for that line.
- Given `count: null`, when the checker runs, then results equal today's results.
- Given the structured-output schema, when it is built, then `count` is listed under required.
- Given a run, when the prompt is built, then it tells the model to attach a claim for a stated count and still carries every row.

## Implementation Notes

- `count-claim.ts` recounts one shared filter per named year. The sentence must name every claimed year and state the claimed counts in year order. Years, `week N`, and `N-point` phrases are not read as counts. A claim whose person or team is in no row, or whose week range is empty or below 1, is dropped.
- `checker.ts` calls it after the cell match and the sentence drops. A line with `count: null` is unchanged.
- The prompt promises a check for a count only, not a rank.
- `npm test`: 171 files, 1233 tests passed after review patches. `tsc` reports the same 10 errors as before this change. ESLint is clean for `src/lib/commentary`.
- Deferred: unclaimed numbers and claim-versus-prose consistency (see `deferred-work.md`).

## Spec Change Log

## Review Triage Log

### 2026-12-14 — Review pass 1
- `medium` `[patch]` Count is matched anywhere in the sentence, not beside its year. Evidence: `sentenceStatesCount` searches the whole sentence, so "seven 2-point wins through week 6" passes a claimed 6, "2-point" satisfies a claimed 2, swapped per-year counts pass, "no" anywhere satisfies 0, and "twenty-one" satisfies 20. This breaks the matrix row "claim says 6, sentence says 7". Raised by blind, edge-case, and verification-gap reviewers.
- `medium` `[patch]` A claim whose `personId` or `team` is in no loaded row, or whose `weekFrom` is after `weekTo` or below 1, recounts to 0 for every year and is confirmed when the sentence says "no" or "none". The false zero is stored.
- `low` `[patch]` The prompt says to attach a claim for "a count or rank", and the claim shape has no rank. The prompt text promises a check that does not exist. Drop "or rank" from the prompt.
- `medium` `[patch]` Two tests pass for the wrong reason. The digest-year `weekTo` test claims 2026:7 while rows recount 6, so the count check drops it, not the range guard. The checker test for a missing year hits the digest-year and unread-year drops before the claim code runs. The test named "does not count a digest year that has only rows after the digest week" fails on the missing-year guard.
- `medium` `[defer]` A line with `count: null` that states a number goes out unverified, and a claim's filter is not compared with the prose (a sentence about one person checked against a league-wide filter). Both are the documented limit: the spec keeps `count: null` as today's check and says other numbers stay the model's reading. Closing it needs a prose parser or a rule on unclaimed numbers, which is a new design.
- `false` Stored sentence is altered by `rewriteTeamPlayPhrase` after the claim check. It only swaps "playing for", "played for", "plays for" for "with", runs on `main` today for every line, and touches no year or count.
- `low` `[reject]` One shared filter cannot express "Alice has 3 and Bob has 2". Intended: the spec says one filter shared by every year. The model writes two lines or leaves `count` null.
- `low` `[reject]` Partially loaded year can confirm a count correct for the rows but wrong in reality. The contract defines existence as the loaded book, and the view loads every year in full.
- `low` `[reject]` Malformed claim with no `years` array throws. `Output.object` schema-validates model output before the checker runs, so production never passes one. Adding a guard is more than a direct correction.
- `low` `[reject]` A claimed year later than the digest year. Rows for a later season do not exist in the view.


## Design Notes

Claim shape: `{ personId, outcome, points, team, weekFrom, weekTo, years: [{ year, count }] }`, every key nullable except `years`. Sample for the prompt, voice only: "Through week 4, 2026 has six 2-point wins. 2025 had three in the same weeks." with `outcome WIN, points 2, weekFrom 1, weekTo 4, years 2026:6, 2025:3`.

Known limit: the sentence check is presence of each claimed year and count, not a parse of the prose. Any other number in a sentence, such as a point total, stays the model's reading of the rows.

## Verification

**Commands:**
- `npm test -- src/lib/commentary` -- expected: all pass
- `npm test` -- expected: all pass
- `npx tsc --noEmit` and `npm run lint` -- expected: no new errors
