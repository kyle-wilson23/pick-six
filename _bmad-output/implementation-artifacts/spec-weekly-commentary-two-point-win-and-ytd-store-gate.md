---
title: 'Drop 2-point-win lone scores and gate year-to-date store order'
type: 'bugfix'
created: '2026-12-25'
status: 'done'
baseline_revision: 'daa842d7fa8b05570a3460bdc89c15ba31e50be8'
review_loop_iteration: 0
followup_review_recommended: true
context:
  - '{project-root}/_bmad-output/planning-artifacts/architecture/architecture-ai-weekly-results-commentary-2026-11-03/ARCHITECTURE-SPINE.md'
  - '{project-root}/_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/failure-modes.md'
warnings: ['multiple-goals', 'oversized']
deferred:
  - summary: >-
      A later confirm pass could re-judge an already kept year-to-date line if the week view lost a named year.
    evidence: |-
      rankingBlocksLine re-reads alreadyKept sentences against the current yearsOnView. If a later load dropped an earlier year named in the kept year-to-date line, that line would stop counting as year-to-date and later lines would stay blocked. Settling this needs a run where the week view years change between passes.
    location: >-
      src/lib/commentary/checker.ts:128-147
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Problem:** Week 16 of 2026 stored "Colin scored a 2-point win on CLE in week 8 of 2024." The lone-score drop misses that paraphrase. Prompt-only ranking also failed: the checker still keeps a different-week past line when digest-year rows through week 16 made a year-to-date line available, and `grade:commentary` passed that stored note.

**Approach:** Widen the lone 2-point drop and the matching grader for the 2-point-win spellings. Add a narrow store gate: when the book has digest-year rows through the digest week, keep a year-to-date line first, then a digest-week fact in an earlier year, and drop a lower-priority line so a later model pass can fill the slot. Make the Tuesday grader fail those same misses. Do not redo or narrow the committed ordinary 1-point drop in `daa842d`.

## Boundaries & Constraints

**Always:** Keep every existing drop, exemption, cited-cell rule, three-line cap, and dollar ceiling. Keep dropping "scored 2 points on TEAM in week W of YEAR" and the date-first lone-score forms. A one-person, one-week, one-year 2-point claim is also dropped when written as "scored a 2-point win", "2 point win", "2-point win", or "two-point win". A year-to-date line is a span of more than one year that ends in the digest year through the digest week and names an earlier year on the view. After that line is kept, prefer a fact about the digest week in an earlier year. Availability is rows, not a precomputed stats menu: digest-year rows through the digest week, and an earlier year that has that week. Drop the lower-priority line in the existing confirm/run loop. Store a kept sentence as the model wrote it. Quiet week after a normal empty finish stays a pass. `grade:commentary` must load the week view so year-to-date checks can see digest-year rows.

**Never:** Replace or narrow an existing lone-score template or the 1-point drop. Drop a sentence that names a second year, a streak/high/low/only claim, several people, or a 2-point crowd. Rewrite a kept sentence, pad to three lines, invent a stats menu, or build a full impact ranker. Change AD-1 beyond this narrow year-to-date-then-same-week gate. Commit or push.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Stored Colin paraphrase | "Colin scored a 2-point win on CLE in week 8 of 2024." + matching cell | Checker drops it; grader fails as `lone-past-score` | No error expected |
| Other 2-point-win spellings | Same claim written "2 point win", "2-point win", or "two-point win" | Dropped | No error expected |
| Existing lone score | "Colin Heritage-Green scored 2 points on CLE in week 8 of 2024." | Still dropped | No error expected |
| Second year / streak / crowd | Same 2-point-win claim naming 2022, a streak, high, low, only, several people, or a 2-point crowd | Kept as written | No error expected |
| YTD available, lower line first | Digest-year rows through the digest week; model proposes the Colin week-8 line and no year-to-date line | Line not kept; later pass may fill | No error expected |
| YTD then same week | Year-to-date line kept; earlier year has the digest week; next line is a different-week fact | Different-week line not kept until a digest-week earlier-year fact is kept | No error expected |
| No digest-year rows | Book has only earlier years | Year-to-date gate does not run; a checker-valid past line may store | No error expected |
| Stored week 16 note | League `cmtjjhbjz000004kywbmpvdkm`, 2026 week 16 | `grade:commentary` fails | No error expected |

</intent-contract>

## Code Map

- `src/lib/commentary/checker.ts` -- `loneSingleResultTemplate` (~47-54) uses `SCORED_SINGLE_RESULT` (~36-37) and `DATED_SINGLE_RESULT` (~44-45). Add 2-point-win forms beside those; keep `WIDER_THAN_ONE_RESULT`, two-year, and players/people guards. `confirmCommentaryLineRecords` (~168-206) is the store loop and already receives `alreadyKept`. Put the year-to-date / same-week gate here so a dropped line does not count toward `MAX_CONFIRMED`. `yearsOnViewThroughDigest` is already imported. Do not change `ordinaryOnePointWeek`.
- `src/lib/commentary/checker.test.ts` -- lone-score tests ~443-565. Add the Colin paraphrase and spelling variants. Keep tests that include digest-year `alice` rows (~56-61, ~254-267, count-claim ~1183-1191) must still pass: either the kept sentence is year-to-date / same-week, or the book has no digest-year rows through the digest week. Add gate tests for the matrix.
- `src/lib/commentary/run-commentary.ts` -- prompt ranking ~173-175 already asks year-to-date first. Rejected examples ~128-137 and ~187-190. Add `Rejected: "Colin scored a 2-point win on CLE in week 8 of 2024."` Do not swap existing rejected lines. The run loop ~411-428 already drops unkept proposals so a later pass can fill.
- `src/lib/commentary/run-commentary.test.ts` -- prompt assertions ~298-306. Add the new rejected example. The span store test ~378-402 currently keeps "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF." with a 2026 week-4 row and no year-to-date line; that store must now wait for a year-to-date line. Default `view` (~73-101) is 2024 only, so most runner tests stay ungated.
- `evals/commentary/assertions.ts` -- copy the widened lone-score rule (~50-76, ~221-226). Add note-level year-to-date failures when `book`, `digestYear`, and `digestWeek` are present: missing year-to-date, year-to-date not first, different-week line while same-week earlier-year was the required second priority. Keep existing modes.
- `evals/commentary/cases/lone-past-score.ts` -- add a sibling golden fail case for the Colin 2-point-win sentence. Add golden fail cases for missing year-to-date, year-to-date not first, and same-week skipped. `load-cases.ts` picks up new `cases/*.ts` files.
- `evals/commentary/assertions.test.ts`, `evals/commentary/load-cases.test.ts` -- explicit fail-case and name lists; add the new cases. `assertions.test.ts` ~53-58 grades `GOOD_PAST_SENTENCE` with no book; that call stays a pass.
- `scripts/grade-stored-commentary.ts` -- `gradeStoredCommentaryRun` (~65-68) passes digest year/week and no book. Load `loadCommentaryWeekView` and pass `book` so year-to-date checks run. `scripts/grade-stored-commentary.test.ts` must mock that load.
- `_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/failure-modes.md` -- year-to-date ranking is listed as out of the deterministic set (~24). Move the new year-to-date / same-week misses into the named table. Leave formal last names and vague wording out.
- Read-only: ordinary 1-point helpers in `checker.ts` ~56-101 and `assertions.ts` ~78-115; dollar ceiling and three-line cap in `run-commentary.ts`.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/checker.ts` -- widen the lone 2-point drop for the 2-point-win spellings, and add the year-to-date then same-week store gate -- closes the stored paraphrase and the ranking miss
- `src/lib/commentary/checker.test.ts` -- assert every I/O matrix checker row and keep the existing lone-score exemptions -- locks drops, keeps, and the gate
- `src/lib/commentary/run-commentary.ts` -- add the Colin rejected example -- discourage the stored wording
- `src/lib/commentary/run-commentary.test.ts` -- assert the new rejected example and update any store that now waits on year-to-date -- keep prompt and run-loop tests exact
- `evals/commentary/assertions.ts` -- copy the widened drop and add the year-to-date grader fails -- stored-note grading must fail week 16
- `evals/commentary/cases/` -- add golden fail cases for the Colin paraphrase and the three year-to-date misses -- production failures enter the golden set
- `evals/commentary/assertions.test.ts` and `evals/commentary/load-cases.test.ts` -- include the new case names -- unit-grade and loader coverage
- `scripts/grade-stored-commentary.ts` and `scripts/grade-stored-commentary.test.ts` -- pass the week-view book into the grader -- year-to-date checks need digest-year rows
- `_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/failure-modes.md` -- list the new deterministic misses and remove year-to-date ranking from the out-of-set list -- the grader now owns that check

**Acceptance Criteria:**
- Given a matching 2-point cell, when the stored Colin 2-point-win sentence is confirmed, then it is not kept.
- Given digest-year rows through the digest week, when confirm runs on a lower-priority line before a year-to-date line is kept, then that line is not stored.
- Given the stored 2026 week 16 note for league `cmtjjhbjz000004kywbmpvdkm`, when `npm run grade:commentary -- cmtjjhbjz000004kywbmpvdkm 2026 16` runs, then it fails.
- Given the existing 1-point, lone-score, cited-cell, cap, and ceiling tests, when `npm test` runs, then they still pass.

## Spec Change Log

## Review Triage Log

### 2026-12-25 — Review pass
- verdicts: 42 findings — high 0, medium 12, low 18, false 11, maybe-false 1
- findings:
  - `[low]` `[reject]` Year-to-date detection accepts only three span-end phrases — the prompt already asks for a span that ends in the digest year through week N, and the count-claim sample uses `Through week N`. Extra dash or spelled-week forms are unlikely in everyday model output, and widening the detector is more than a direct correction.
  - `[medium]` `[patch]` The 2-point-win drop matched any sentence with those spellings — `The 2024 season had a 2-point win.` and `Colin scored a two-point win on CLE.` matched `TWO_POINT_WIN`. The drop now also requires one named week and one named year.
  - `[low]` `[reject]` `two point win` and `2point win` miss the new drop — the intent listed `2 point win`, `2-point win`, and `two-point win`. Those listed forms match. The extra space/no-separator forms are outside that list.
  - `[low]` `[reject]` The prompt does not name the three span-end phrases or reject every 2-point-win spelling — the prompt already asks for year-to-date through week N, and the stored Colin sentence is now a Rejected example. Adding more prompt wording is not required to store or grade the miss.
  - `[medium]` `[patch]` The year-to-date gate was untested on the `alreadyKept` run-loop path — gate tests called `confirmCommentaryLines` only. A `confirmCommentaryLineRecords` test now keeps a same-week line after a kept year-to-date line and still holds a different-week line until then.
  - `[medium]` `[patch]` The same-week hold was untested when no earlier year has the digest week — gated books all had 2024 week 4. A checker keep now stores a different-week line after year-to-date when the earlier year has only week 8.
  - `[low]` `[reject]` No golden pass case for a correctly ordered note on a digest-year book — `good-kept-line` stays ungated by design, and checker/grader tests now cover the gated keep path.
  - `[medium]` `[patch]` The grader did not pin the 2-point-win spellings or exemptions — `assertions.test.ts` now grades the checker spelling and exemption sentences.
  - `[false]` `[reject]` AD-1 still says the app does not rank impact — the intent called this a narrow store-gate product change and did not ask to rewrite the architecture spine.
  - `[low]` `[patch]` `failure-modes.md` still said ranking waits for a subjective judge — the closing sentence now leaves year-to-date ranking in the deterministic set.
  - `[false]` `[reject]` A year-to-date line can open the gate without a count — the intent defines year-to-date as a multi-year span ending in the digest year through the digest week, not as a count claim.
  - `[low]` `[reject]` Same-week detection requires `week N` and a named earlier year — digest-week facts in this product name the week, and a cited cell without that wording is unlikely in everyday notes.
  - `[medium]` `[patch]` `grade:commentary` `main()` could omit the week-view book without a unit test failing — `gradeStoredCommentaryCli` now loads the book, and the unit test runs that helper.
  - `[false]` `[reject]` Checker and grader copies of the new helpers can drift — those files already duplicated the lone-score and 1-point helpers before this change.
  - `[low]` `[reject]` Checker misses spaced `two point win` — same listed-spelling limit as the blind-hunter spelling finding.
  - `[low]` `[reject]` Grader misses spaced `two point win` — same listed-spelling limit.
  - `[false]` `[reject]` Two people joined by `and` would be dropped — `severalPeopleOrCrowd` treats `and` plus a capital as several people, so `Colin and Alice scored a 2-point win...` is kept.
  - `[false]` `[reject]` Grader would flag a two-person `and` 2-point-win as lone-past-score — same `and` guard as the checker.
  - `[low]` `[reject]` A one-person line that says `player` is kept — the crowd exemption is the safe side of `do not drop a 2-point crowd`, and a lone `player` wording is unlikely.
  - `[low]` `[reject]` Grader keeps a lone `player` 2-point-win — same crowd-exemption reading.
  - `[low]` `[reject]` A single name followed by a comma is treated as several people — `Colin, scored a 2-point win...` is unlikely model output.
  - `[low]` `[reject]` `weeks 1 to N` is not a year-to-date span-end — the detector accepts the listed `week 1 to N` form.
  - `[low]` `[reject]` Grader misses `weeks 1 to N` — same listed span-end forms.
  - `[low]` `[reject]` `week 1 through N` is not accepted — the detector accepts `weeks 1 through N`.
  - `[low]` `[reject]` A span that says `through week N of` an earlier year can still count as year-to-date if the digest year is also named — that mixed wording is unlikely beside the prompt's `through week N` instruction.
  - `[low]` `[reject]` Grader accepts that mixed earlier-year span as year-to-date — same unlikely wording.
  - `[low]` `[reject]` A same-week fact that omits the word `week` stays blocked — digest-week facts in this product name the week.
  - `[maybe-false]` `[defer]` A later week-view reload could make a kept year-to-date line stop qualifying — `alreadyKept` is re-checked against the current view. Settling this needs a run whose years on view change between passes. If true, later lines could stay blocked.
  - `[false]` `[reject]` A missing run would lose the health signal if week-view load throws — `loadCommentaryWeekView` returns rows for an unknown league rather than throwing, and a missing run still grades as a health signal after that load.
  - `[medium]` `[patch]` Year-to-date gate ignores `alreadyKept` across confirm passes — verification-gap evidence showed the run loop uses `alreadyKept` and the original tests did not. The new `alreadyKept` checker test covers that path.
  - `[medium]` `[patch]` `grade:commentary` `main()` can omit the week-view book — verification-gap evidence showed the unit test supplied the book itself. The CLI helper test now runs the production wiring.
  - `[medium]` `[patch]` Year-to-date span-end forms other than `through week N` were unpinned — checker and grader tests now keep `weeks 1 through N` and `week 1 to N`.
  - `[medium]` `[patch]` Same-week hold was untested when no earlier year has the digest week — checker and grader tests now cover that branch.
  - `[medium]` `[patch]` Grader 2-point-win rule was pinned on one failing sentence — grader tests now cover the listed spellings and exemptions.
  - `[false]` `[reject]` Year-to-date meaning in the intent is broader than the three detector phrases — the prompt and intent both say the span ends through the digest week, and `through week N` is that wording.
  - `[false]` `[reject]` Same-week meaning requires `week N` — a fact about the digest week in this product names that week.
  - `[false]` `[reject]` Ranking tests use a stand-in different-week line instead of the Colin sentence — the Colin paraphrase is dropped as a lone score before ranking, and the stand-in still proves a different-week line cannot fill the slot.
  - `[medium]` `[patch]` No test showed a later pass filling a slot after year-to-date was kept — same `alreadyKept` gap as the verification-gap finding; the new checker test covers the later batch.
  - `[false]` `[reject]` Grader tests use synthetic fixtures rather than the stored week 16 note — `npm run grade:commentary -- cmtjjhbjz000004kywbmpvdkm 2026 16` failed that stored note.
  - `[medium]` `[patch]` Lone-score drop fired on phrase presence without one week and one year — same over-drop as the blind-hunter finding; the drop now requires one week and one year.
  - `[false]` `[reject]` Tests use digest week 4 rather than week 16 — the gate and drop rules are digest-relative, and the stored week 16 note was graded on the CLI.
  - `[low]` `[patch]` `failure-modes.md` still said ranking waits for a judge — same leftover sentence as the blind-hunter docs finding; the closing paragraph was edited.

## Design Notes

Year-to-date detection: the sentence names the digest year, names an earlier year on the view, and names the digest week as the end of the span (`through week N`, `weeks 1 through N`, or `week 1 to N`). A same-week earlier-year fact names the digest week and an earlier year and is not that year-to-date span. "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF." is same-week, not year-to-date. A line that is neither is lower priority, including the Colin week-8 line.

Gate order, only when digest-year rows exist through the digest week and an earlier year is on the view: keep no lower-priority or same-week line until a year-to-date line is kept. After that, if an earlier year has the digest week, keep no different-week line until a same-week earlier-year fact is kept. If the model proposes year-to-date after a lower line in the same batch, drop the lower line and keep the year-to-date line. Do not reorder already kept sentences.

Golden pass books that have no digest-year rows, including `good-kept-line`, stay ungated.

## Verification

**Commands:**
- `npm test` -- expected: all pass
- `npm run eval:commentary:fixture` -- expected: all golden cases pass
- `npm run eval:commentary` -- expected: live golden-set eval completes when commentary gateway env is available
- `npm run grade:commentary -- cmtjjhbjz000004kywbmpvdkm 2026 16` -- expected: fail

## Auto Run Result

Status: done

Summary: The checker and Tuesday grader now drop a one-person, one-week, one-year 2-point-win paraphrase, including the stored Colin sentence. When digest-year rows exist through the digest week, the store keeps a year-to-date line first, then a digest-week fact in an earlier year, and drops a lower-priority line so a later pass can fill the slot. `grade:commentary` loads the week view and fails the stored 2026 week 16 note.

Files changed:
- `src/lib/commentary/checker.ts` — widen the lone 2-point-win drop and add the year-to-date / same-week store gate
- `src/lib/commentary/checker.test.ts` — drop, exemption, gate, `alreadyKept`, and span-end coverage
- `src/lib/commentary/run-commentary.ts` — reject the stored Colin 2-point-win sentence
- `src/lib/commentary/run-commentary.test.ts` — assert the new rejected example and year-to-date-first store
- `evals/commentary/assertions.ts` — copy the widened drop and add year-to-date grader fails
- `evals/commentary/assertions.test.ts` — grade the new fail cases, spellings, and exemptions
- `evals/commentary/load-cases.test.ts` — load the new golden case names
- `evals/commentary/cases/lone-past-score-two-point-win.ts` — golden fail for the Colin paraphrase
- `evals/commentary/cases/missing-year-to-date.ts` — golden fail for a missing year-to-date line
- `evals/commentary/cases/year-to-date-not-first.ts` — golden fail when year-to-date is not first
- `evals/commentary/cases/same-week-skipped.ts` — golden fail when a different-week line skips same-week
- `scripts/grade-stored-commentary.ts` — load the week-view book on the CLI path
- `scripts/grade-stored-commentary.test.ts` — assert the CLI helper fails `missing-year-to-date`
- `package.json` — run `grade:commentary` with `tsx --conditions=react-server`
- `_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/failure-modes.md` — name the new deterministic misses

Review findings breakdown: patched the over-broad 2-point-win drop, the `alreadyKept` gate test, span-end coverage, the no-digest-week branch, grader spelling/exemption coverage, CLI book wiring, and the leftover `failure-modes.md` ranking sentence. Deferred the unverified week-view reload case. Rejected extra 2-point-win spellings outside the intent list, extra year-to-date dash/spelled-week forms, AD-1 spine edits, duplicated checker/grader helpers, crowd/comma exemption edge wording, and intent-alignment notes that the week-16 CLI and digest-relative tests already cover.

Follow-up review recommendation: true. This pass patched more than one medium entry. Unverified risk: live `npm run eval:commentary` did not run because commentary gateway env is unset. Patched counts: high 0, medium 8 entries, low 1.

Verification:
- `npm test` — 177 files, 1338 tests passed
- `npm run eval:commentary:fixture` — 19 golden cases passed
- `npm run eval:commentary` — skipped; `.env.local` has no commentary gateway keys
- `npm run grade:commentary -- cmtjjhbjz000004kywbmpvdkm 2026 16` — failed as required (`lone-past-score`, `missing-year-to-date`, plus the already-committed ordinary 1-point miss)

Residual risks: year-to-date detection still keys off `through week N`, `weeks 1 through N`, and `week 1 to N`. Nothing was committed or pushed.
