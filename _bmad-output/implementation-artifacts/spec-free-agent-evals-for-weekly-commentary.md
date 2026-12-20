---
title: 'Free agent evals for weekly commentary'
type: 'feature'
created: '2026-12-20'
status: 'done'
review_loop_iteration: 0
followup_review_recommended: true
baseline_revision: '4fadc4d99c28df6424cba1ae054227ac3c3b80ee'
baseline_commit: '4fadc4d99c28df6424cba1ae054227ac3c3b80ee'
context:
  - '{project-root}/_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/SPEC.md'
  - '{project-root}/_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/stack.md'
  - '{project-root}/_bmad-output/specs/spec-free-agent-evals-for-weekly-commentary/failure-modes.md'
  - '{project-root}/_bmad-output/specs/spec-ai-weekly-results-commentary/SPEC.md'
  - '{project-root}/docs/project-context.md'
warnings: ['multiple-goals', 'oversized']
deferred:
  - summary: >-
      Vercel project Node was not changed from this run; only repo pins and docs name >= 22.12.0.
    evidence: |-
      docs/deployment.md now lists Node >= 22.12.0, but vercel.json has no Node field and the dashboard setting is outside the diff.
    location: >-
      docs/deployment.md
    severity: low
  - summary: >-
      Live golden-set spend was not executed because commentary gateway env is absent locally.
    evidence: |-
      npm run eval:commentary failed with "Live commentary eval needs COMMENTARY_MODEL_ID". .env.local has those keys empty. What would settle it: a live run with COMMENTARY_MODEL_ID, AI_GATEWAY_API_KEY, and the price vars set.
    location: >-
      evals/commentary/harness.ts
    severity: medium (unverified)
  - summary: >-
      Lockfile @esbuild optional packages may have lost the dev flag during the Vitest 5 install.
    evidence: |-
      Review claimed @esbuild/* entries lost "dev": true. Would settle by comparing those lockfile records to the pre-change lockfile and an npm production install.
    location: >-
      package-lock.json
    severity: low (unverified)
---

<intent-contract>

## Intent

**Problem:** The Tuesday note is 0–3 checked lines, but nothing scores whether a kept note regresses on known failure modes, and the unit suite is still on Node 20 and Vitest 3, which cannot host the chosen eval runner.

**Approach:** Move local and CI Node to >= 22.12.0 and the unit suite to Vitest 5 with Vite >= 6.4.0, then add a repo golden-set eval on pinned `vitest-evals` that wraps `runCommentary` or grades stored `CommentaryRun.sentences`. Default eval is live and spends; fixture mode does not call the model. No LLM judge in this slice.

## Boundaries & Constraints

**Always:** Keep the fact-checker as the store gate. Score the note after the checker. Production model stays `gpt-4.1-mini` / `openai/gpt-4.1-mini`. Cases and assertions live in repo files. Deterministic checks run first. `npm test` stays the unit suite. Eval software stays $0. A stored note that is exactly `Quiet week. Nothing new for the record book.` after a normal finish with nothing confirmed is a pass. CAP-5: no judge until a named subjective failure is identified and calibrated; a judge verdict does not fail a release.

**Never:** Change the commentary model or rewrite the checker. Drop or rewrite a kept sentence from evals. Invent a second commentary path. Add Langfuse, Evalite, OpenAI hosted Evals, or a paid eval product. Run the golden-set eval on every unit-test CI. Let a judge gate a release. Store cited cells on `CommentaryRun` (sentences stay `string[]`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Unit suite | Node >= 22.12.0, Vitest 5.x, Vite >= 6.4.0 | `npm test` passes the existing 172 tests | Fix suite breaks; do not skip files |
| Live golden eval | `npm run eval:commentary`, gateway env present | Calls production model via `runCommentary`, scores stored sentences, spends | Missing gateway env fails the live run with a clear error |
| Fixture golden eval | `npm run eval:commentary:fixture` | Same assertions, no model call, no spend | N/A |
| Known bad note | Stored or fixture note matching a `failure-modes.md` name | Case fails because that bad note was accepted | N/A |
| Known good / quiet week | Checker-valid lines, or exact quiet-week sentence after empty confirm | Case passes | N/A |
| Stored Tuesday note | Load `CommentaryRun.sentences` for a league-week | Same assertions, pass or fail, no model call | Missing run: fail with a health signal, do not regenerate |
| New golden case | Add a repo case file | Eval picks it up; no hosted export | N/A |
| Judge | No named subjective failure, no measured agreement | No judge runs | N/A |

</intent-contract>

## Code Map

- `package.json` -- `vitest ^3.2.4`, `@types/node ^20`, no `engines`, no direct `vite`, scripts `test` / `test:watch` only
- `vitest.config.ts` -- aliases `@` and `server-only`; `include` is unit tests only; no `clearMocks`
- `src/lib/commentary/run-commentary.ts` -- `runCommentary` L517; stores `sentences: string[]`; model `openai/gpt-4.1-mini` via `readCommentaryConfig`
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` / `confirmCommentaryLineRecords`; store gate; evals must not change it
- `src/lib/commentary/checker.test.ts` -- reusable `digest`, `alice`, `line()`, production bad sentences for each failure mode
- `src/lib/commentary/run-commentary.test.ts` -- `modelResult`, mocked `generateText` + `loadCommentaryWeekView`; fixture-mode pattern
- `src/lib/commentary/quiet-week.ts` -- `QUIET_WEEK_SENTENCE`
- `src/lib/commentary/commentary-config.ts` -- live call needs `COMMENTARY_MODEL_ID`, `AI_GATEWAY_API_KEY`, token price envs
- `prisma/schema.prisma` -- `CommentaryRun.sentences String[]` L441; unique league-year-week
- `src/lib/commentary/digest-sentences.ts` -- completed-run sentence loader used by digest/admin
- `.env.example` -- commentary gateway vars L83–90
- `docs/project-context.md`, `.cursor/rules/post-change-testing.mdc` -- already say to run the golden-set eval; add the command name
- `docs/deployment.md`, `README.md` -- no Node pin today; Vercel is the deploy CI; no `.github/` workflows
- Mock-reset risk (Vitest 5 `clearMocks` default true): `AdminEmailComposer.test.tsx`, `AdminOnDemandEmailCard.test.tsx`, `map-with-concurrency.test.ts`, `weather/client.test.ts`, `log-event.test.ts`, `effective-odds.test.ts`, `hybrid-schedule-isolation.test.ts`, `resolve-games-for-league.test.ts`, `get-league-week-peer-picks.test.ts`, `submit-user-report.test.ts`, `finalize-nfl-week.test.ts`, `get-league-peer-pick-history.test.ts`, `get-league-standings.test.ts`, `get-personal-pick-history.test.ts`, `score-nfl-week.test.ts`
- Read-only: checker, commentary prompt/contract, production model id

## Tasks & Acceptance

**Execution:**
- `package.json` -- pin `engines.node` to `>=22.12.0`; bump `vitest` to 5.x; add direct `vite` >= 6.4.0; bump `@types/node` to ^22; pin `vitest-evals` at exact `0.19.0`; add `eval:commentary` (live default) and `eval:commentary:fixture` -- CAP-1 peers and CAP-2 commands
- `.nvmrc` -- write `22.12.0` -- local Node pin
- `vitest.config.ts` -- keep unit `include`; keep aliases; set `clearMocks` only as needed so the existing suite passes -- Vitest 5 migration
- `src/components/admin/AdminEmailComposer.test.tsx` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/components/admin/AdminOnDemandEmailCard.test.tsx` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/email/map-with-concurrency.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/integrations/weather/client.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/logging/log-event.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/nfl/effective-odds.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/nfl/hybrid-schedule-isolation.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/nfl/resolve-games-for-league.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/picks/get-league-week-peer-picks.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/reports/submit-user-report.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/scoring/finalize-nfl-week.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/scoring/get-league-peer-pick-history.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/scoring/get-league-standings.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/scoring/get-personal-pick-history.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `src/lib/scoring/score-nfl-week.test.ts` -- reset mocks so the file passes under Vitest 5 -- `clearMocks` default
- `vitest.evals.config.ts` -- separate eval config; do not add eval files to `npm test` -- unit and eval stay separate
- `evals/commentary/cases/` -- one repo file per `failure-modes.md` name, plus a quiet-week pass case; each file has input book or fixture, expected pass/fail, and failure-mode name -- CAP-2 and CAP-4
- `evals/commentary/assertions.ts` -- deterministic assertions on stored sentences (line count, banned phrases, unnamed years, quiet-week, lone-score shapes, repeated fact, ordinary 1-point, leftover playing-for, padding/cap) -- cheapest check that can count the error
- `evals/commentary/assertions.test.ts` -- unit-test the I/O matrix sentence cases, including quiet-week pass and each named bad note -- no live model
- `evals/commentary/harness.ts` -- wrap `runCommentary`; feed each case book through the same week-view seam `run-commentary.test.ts` already stubs; live mode calls the production model; fixture mode stubs `generateText` and must not call the gateway -- no second commentary path
- `evals/commentary/golden.eval.ts` -- vitest-evals cases that run deterministic assertions first; a known bad note fails and a known good note passes -- CAP-2
- `scripts/grade-stored-commentary.ts` -- load `CommentaryRun.sentences` by league-year-week and run the same assertions; non-zero exit on fail; never call the model -- CAP-3
- `scripts/grade-stored-commentary.test.ts` -- missing run fails; completed sentences grade without a model call -- CAP-3
- `package.json` -- add `grade:commentary` for that script -- on-demand health signal
- `docs/project-context.md` -- name `npm run eval:commentary`, fixture mode, and `npm run grade:commentary` -- agent instruction
- `.cursor/rules/post-change-testing.mdc` -- name the same commands -- post-change eval
- `README.md` -- state Node >= 22.12.0 and the eval/grade commands; eval is not part of `npm test` -- maintainer surface
- `docs/deployment.md` -- state Vercel Node >= 22.12.0 -- CI/deploy pin
- `src/lib/commentary/checker.ts` -- leave unchanged -- contract freeze
- `src/lib/commentary/run-commentary.ts` -- leave unchanged -- contract freeze

**Acceptance Criteria:**
- Given Node >= 22.12.0, when `npm test` runs, then Vitest is 5.x, Vite >= 6.4.0 is installed, and the existing unit tests pass
- Given callable commentary env, when `npm run eval:commentary` runs, then each golden case scores the post-checker note and the run calls the live model
- Given fixture mode, when `npm run eval:commentary:fixture` runs, then the same cases score and the gateway is not called
- Given fixture mode and a golden case whose note matches a named failure mode, when `npm run eval:commentary:fixture` runs, then that case fails
- Given a completed stored run, when `npm run grade:commentary` runs, then it loads `sentences` and returns pass or fail without calling the model
- Given a new repo case file under `evals/commentary/cases/`, when `npm run eval:commentary:fixture` runs, then that case is included
- Given this slice, when `npm run eval:commentary:fixture` runs, then no LLM judge executes

## Spec Change Log

## Review Triage Log

### 2026-12-20 — Review pass
- verdicts: 56 findings — high 0, medium 21, low 20, false 13, maybe-false 2
- findings:
  - `[medium]` `[patch]` grade:commentary omits digest context — `gradeStoredCommentaryRun` calls `gradeCommentaryNote(run.sentences)` with no year; `"Alice had a strong showing in week 4 of 2026."` stored-grades as pass
  - `[false]` `[reject]` live eval never grades canned `goldenCase.note` — live mode scores the post-checker stored note, which is the CAP-2 surface
  - `[medium]` `[patch]` live eval never asserts `generateText` ran — `golden.eval.ts` only requires `storedGrade.ok`
  - `[medium]` `[patch]` fixture eval never asserts stub `generateTextCalls` — only `artifacts.mode === "fixture"`
  - `[medium]` `[patch]` checker-leak case is also a banned phrase — `"An all-time mark in 2022."` matches `all-time`
  - `[medium]` `[patch]` no golden pass case for a checker-valid kept line — only quiet-week is `expected: pass`
  - `[low]` `[patch]` quiet-week runner path never asserts the stored quiet-week sentence — quiet-week case only requires `storedGrade.ok`
  - `[medium]` `[patch]` empty `sentences` grades as pass — `gradeCommentaryNote([])` returned `{ ok: true }`
  - `[medium]` `[patch]` eval `yearsOnView` diverges from `yearsOnViewThroughDigest` — eval drops years after the digest year; checker keeps them
  - `[low]` `[reject]` duplicated checker regexes — sharing would require checker exports the freeze forbids; drift is handled by the yearsOnView patch
  - `[false]` `[reject]` `npm test` including `evals/**/*.test.ts` pulls harness mocks — helper tests are supposed to run in the unit suite; `*.eval.ts` stays out
  - `[low]` `[patch]` `load-cases.test.ts` writes a real case file into `cases/` — leftover file would join the next eval
  - `[low]` `[reject]` assertions tests do not require good notes to be free of extra failures — quiet-week and `GOOD_PAST_SENTENCE` already assert `grade.ok`
  - `[low]` `[patch]` live-env test only covers missing model id — missing key and wrong model are implemented but untested
  - `[low]` `[reject]` no `engine-strict` / README `nvm use` — Node 22 is pinned in `engines` and `.nvmrc`; Vitest 5 fails loudly on Node 20
  - `[low]` `[defer]` Vercel project Node is not set from the repo — dashboard setting is outside the diff; docs name the floor
  - `[low]` `[reject]` `.env.example` omits `COMMENTARY_EVAL_MODE` — fixture mode is an npm script, not a required local env
  - `[low]` `[reject]` no-judge scan covers three files — no judge exists in this slice; CAP-5 is a gate
  - `[low]` `[patch]` grade tests skip lookup key and non-COMPLETED health — missing-run mock still passes if the week key is wrong
  - `[false]` `[reject]` `clearMocks` left unset — suite passed on Vitest 5 after the 15 file resets
  - `[maybe-false]` `[defer]` lockfile `@esbuild/*` lost `"dev": true` — optional platform packages; would need a lockfile provenance check to prove install harm
  - `[low]` `[reject]` `isGoldenCase` is shallow — cases are repo-authored; a bad file already throws on load
  - `[low]` `[reject]` quiet-week `failureMode` is not in `COMMENTARY_FAILURE_MODES` — pass case still names itself
  - `[false]` `[reject]` line-cap filler sentences unproven — fixture eval requires stored output to pass, and it did
  - `[medium]` `[patch]` empty sentences pass grading — same empty-note defect as above
  - `[medium]` `[patch]` golden eval does not require COMPLETED / non-empty stored note — stopped `runCommentary` returns `sentences: []`
  - `[medium]` `[patch]` harness returns sentences for a non-COMPLETED row — `storedStatus` is recorded and unused
  - `[medium]` `[patch]` stored grading has no digest/book — same context defect
  - `[medium]` `[patch]` COMPLETED empty sentences report pass — same empty-note defect
  - `[low]` `[reject]` quiet-week trailing space still passes — checker drop is exact-match; everyday stored notes use the exact app sentence
  - `[false]` `[reject]` non-string sentence throws — Prisma `sentences` is `String[]`
  - `[false]` `[reject]` non-numeric live prices skip the model and still pass — `readCommentaryConfig` marks uncallable; after the empty-note patch that run fails
  - `[false]` `[reject]` fixture inherits invalid prices — fixture setup fills blanks; invalid pre-set prices make the runner uncallable and fail after the empty-note patch
  - `[low]` `[reject]` year/week zero lookup — missing row already fails as a health signal
  - `[low]` `[reject]` digest year/week load validation — repo cases carry numeric digest fields
  - `[low]` `[reject]` note/fixtureLines item validation — repo cases carry strings and line objects
  - `[medium]` `[patch]` future year on book treated as off-view — same yearsOnView defect
  - `[medium]` `[patch]` live mode never asserts generateTextCalls > 0 — same live-call defect
  - `[medium]` `[patch]` claim: stored grade omits context — verified by stored-current pass without context
  - `[false]` `[reject]` claim: fixture case fails vs Vitest passes — a known bad note is rejected by assertions; the eval case passing means the rejection worked
  - `[medium]` `[patch]` golden eval treats empty stored note as pass — pre-verified gap; `gradeCommentaryNote([])` is ok
  - `[medium]` `[patch]` fixture eval never checks the model stub ran — pre-verified gap
  - `[low]` `[patch]` live env guard only tested for missing model id — pre-verified gap
  - `[medium]` `[patch]` stored-note grading omits digest context — pre-verified gap
  - `[low]` `[patch]` stored-run lookup and incomplete-run health untested — pre-verified gap
  - `[medium]` `[patch]` empty completed sentences grade as pass — verified other finding
  - `[medium]` `[patch]` stored grade passes context-dependent notes — verified other finding
  - `[medium]` `[patch]` harness grades non-COMPLETED empty sentences — verified other finding
  - `[false]` `[reject]` intent read as one story only — invocation attached the full spec and stories list, then continued the build
  - `[maybe-false]` `[defer]` live spend path was not executed — gateway env is absent locally; missing-env error was verified
  - `[false]` `[reject]` stored-grade tests mock Prisma — CLI loaded a real completed row and printed pass
  - `[false]` `[reject]` helper tests on `npm test` violate eval separation — `golden.eval.ts` stays on the eval command
  - `[low]` `[defer]` Vercel Node setting unchanged — same dashboard residual
  - `[false]` `[reject]` mocked week view is a second commentary path — harness still calls `runCommentary`
  - `[low]` `[reject]` cases are hand-written rather than ingested marked notes — first set is the named failure-mode table
  - `[false]` `[reject]` fixture canned-note check is the wrong surface — CAP-2 still scores the stored post-checker note after `run()`
- patch actions: empty notes now fail; year-on-view uses `yearsOnViewThroughDigest`; evals require COMPLETED, non-empty stored sentences, and `generateTextCalls > 0`; stored grading uses CLI year/week; checker-leak and good-kept-line cases updated; grade/live-env/load-cases tests extended.

## Design Notes

`CommentaryRun.sentences` is `string[]` with no cited cells. Stored-note grading uses sentence-level assertions only. Cell and count proof stay in the checker during `runCommentary`. Golden live cases wrap `runCommentary`; they do not reimplement generation.

Each golden case carries its own book. The harness stubs `loadCommentaryWeekView` with that book so live and fixture runs do not need a production league row. Live mode still calls the production model through `runCommentary`. Fixture mode also stubs `generateText`.

Local Node is currently v20.19.0. CAP-1 cannot be verified until Node >= 22.12.0 is on PATH.

CAP-5 stays unimplemented: wording, ranking, and “is this a good note?” wait for a named subjective failure and human calibration.

## Verification

**Commands:**
- `node -v` -- expected: >= v22.12.0
- `npx vitest --version` -- expected: 5.x
- `npm test` -- expected: existing unit suite passes
- `npm run eval:commentary:fixture` -- expected: golden set runs with no model call
- `npm run eval:commentary` -- expected: live run that calls the model; fails clearly if commentary gateway env is missing
- `npm run grade:commentary -- <leagueId> <year> <week>` -- expected: pass/fail from stored sentences, no model call

**Manual checks (if no CLI):**
- Vercel project Node is >= 22.12.0 after the pin lands
- `npm test` include list does not pick up `*.eval.ts`

## Auto Run Result

Status: done

### Summary
Moved the unit suite to Node >= 22.12.0 and Vitest 5, added a pinned `vitest-evals` golden set for weekly commentary, and added stored-note grading. The checker and `runCommentary` were left unchanged. No LLM judge was added.

### Files changed
- `package.json`, `package-lock.json`, `.nvmrc` — Node 22 / Vitest 5 / Vite 6.4 / `vitest-evals@0.19.0` pins and eval scripts
- `vitest.config.ts`, `vitest.evals.config.ts` — unit suite vs eval command split
- 15 existing `*.test.ts(x)` files — mock resets for Vitest 5
- `evals/commentary/**` — cases, assertions, harness, fixture/live eval
- `scripts/grade-stored-commentary.ts` and test — CAP-3 health grade
- `README.md`, `docs/deployment.md`, `docs/project-context.md`, `.cursor/rules/post-change-testing.mdc` — Node floor and command names
- `_bmad-output/implementation-artifacts/spec-free-agent-evals-for-weekly-commentary.md` — this run's spec

### Review findings
- Patches applied: empty-note fail, checker year-on-view helper, COMPLETED/`generateTextCalls` eval guards, stored grade digest year/week, checker-leak and good-kept-line cases, extra tests
- Deferred: Vercel dashboard Node; live spend run without gateway env; possible lockfile `@esbuild` dev-flag drift
- Rejected: live eval not grading canned notes; fixture Vitest pass when a bad note is rejected; helper tests on `npm test`; duplicated checker regexes; missing `engine-strict`; `.env.example` fixture flag; shallow case validation; quiet-week mode name; line-cap filler; trailing-space quiet week; non-string sentences; invalid prices; zero year/week; mocked week view as a second path; hand-written first cases; one-story-only reading

### Follow-up review
`followup_review_recommended: true` because this first pass patched more than one medium entry. Unverified risk: live `npm run eval:commentary` has not spent against the production model, and stored grading still has no book, so year-on-view leak checks do not run on `grade:commentary`. Patched counts: high 0, medium 7 grouped entries, low 4.

### Verification
- Node v22.24.0, Vitest 5.1.2, Vite 6.4.6
- `npm test`: 177 files, 1300 tests passed
- `npm run eval:commentary:fixture`: 14 cases passed
- `npm run eval:commentary`: failed clearly on missing `COMMENTARY_MODEL_ID`
- `npm run grade:commentary -- missing-league 2026 4`: health fail, exit 1
- `npm run grade:commentary -- cmtjjhbjz000004kywbmpvdkm 2026 15`: pass

### Residual risks
- Default shell Node is still v20.19.0; use Node >= 22.12.0
- Vercel project Node still needs a dashboard check
- Live spend eval still needs commentary gateway env
- CAP-5 judge remains unimplemented on purpose
