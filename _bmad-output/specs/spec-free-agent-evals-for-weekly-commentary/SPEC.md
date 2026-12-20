---
id: SPEC-free-agent-evals-for-weekly-commentary
companions:
  - stack.md
  - failure-modes.md
  - ../spec-ai-weekly-results-commentary/SPEC.md
  - ../../../docs/project-context.md
sources:
  - ../../planning-artifacts/research/technical-free-agent-evals-for-weekly-commentary-2026-12-20/research.md
  - ../../planning-artifacts/research/technical-free-agent-evals-for-weekly-commentary-2026-12-20/digests/followup-vitest5-2026-12-20.md
  - ../../planning-artifacts/research/technical-free-agent-evals-for-weekly-commentary-2026-12-20/imports/claims.json
  - ../../planning-artifacts/research/technical-free-agent-evals-for-weekly-commentary-2026-12-20/research-briefing.html
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate. Source documents listed in frontmatter are for traceability — consult them only if you need narrative rationale or prose color this contract intentionally omits.

# Free agent evals for weekly commentary

## Why

The Tuesday note is 0 to 3 model-written lines, or the quiet-week sentence. The checker proves cited cells and counts. It does not score whether a kept line is a good weekly observation, catch a wording or ranking regression, or grade the stored Tuesday note. Kyle pays for model use and wants that loop to stay free. Public model scores do not certify this note. Kyle accepted moving this repo to Node 22 and Vitest 5 so the evals can sit on the existing test runner.

## Capabilities

- **CAP-1**
  - **intent:** The repo unit suite runs on Node 22 and Vitest 5 so the eval runner's peer range is met.
  - **success:** Local and CI use Node.js >= 22.12.0. Vitest is 5.x. Vite >= 6.4.0 is present. The existing unit tests pass.

- **CAP-2**
  - **intent:** A maintainer can run a golden-set eval that scores weekly commentary notes against named failure modes.
  - **success:** Each case has an input book or fixture, expected pass/fail rules, and a failure-mode name. Deterministic assertions run first. A case fails when a known bad note is accepted or a known good note is rejected. The default run calls the live model and spends. Fixture mode is available and does not call the model. An agent runs the eval after a commentary change. A maintainer can also run it on demand.

- **CAP-3**
  - **intent:** After a Tuesday commentary run, the stored note can be graded with those same assertions without regenerating it.
  - **success:** Loading the stored sentences and running the assertions yields pass or fail. A fail is a health signal. The grade does not call the commentary model.

- **CAP-4**
  - **intent:** Golden cases stay in the repo and grow from production notes a human marked bad.
  - **success:** A new case is a repo file. Leaving the eval runner does not require exporting cases from a hosted product.

- **CAP-5**
  - **intent:** A subjective quality that a string check cannot count is scored by an LLM judge only after that judge is compared with human labels on this league's notes.
  - **success:** No judge runs until a named subjective failure is identified. Until a measured agreement rate exists, a judge verdict does not fail a release by itself. The judge model is not the model under test.

## Constraints

- Eval software and hosting stay at $0. The first slice adds no paid eval or observability product.
- The existing fact-checker stays. Evals do not rewrite a kept sentence, drop a line the checker kept, or replace the checker as the store gate.
- The commentary model and the commentary contract in `SPEC-ai-weekly-results-commentary` stay unchanged. Production model is `gpt-4.1-mini`. Gateway model id is `openai/gpt-4.1-mini`.
- Evals score the note the run stores, after the checker. The checker still drops unconfirmed lines. Evals catch regressions the checker does not count, and a checker leak.
- The stored note is `CommentaryRun.sentences` for that league-week.
- Use the cheapest check that can count the error. Prefer binary pass/fail. Schema, line count, and banned phrases stay deterministic.
- Evals wrap the production commentary runner or score a stored note. They do not invent a second commentary path.
- Golden-set evals default to the live commentary model and spend. Fixture mode is configurable and does not call the model.
- Repo context tells an agent to run the golden-set eval after a commentary change, including a `bmad-build` run that touches commentary. The eval is also available on demand. It does not run on every unit-test CI.
- Golden cases and assertions live in repo files, so leaving the runner package is a runner swap.
- Pin the eval runner at an exact version. It is still pre-1.0.
- Unit tests and evals stay separate commands. `npm test` remains the unit suite.
- A product eval is a regression suite over this product's failure modes, not a public model leaderboard.
- Hosted dashboards, continuous monitoring, and long retention are out of the first slice. One weekly note does not need them.
- How the runner is chosen and pinned is `stack.md`. Starting deterministic failures are `failure-modes.md`.

## Non-goals

- Changing the commentary model.
- Rewriting the fact-checker.
- A paid eval or observability product.
- Langfuse, or any hosted dashboard, in the first slice.
- A public model leaderboard.
- Continuous monitoring.
- A judge gating a release before human calibration.
- Evalite, or OpenAI hosted Evals.
- Replacing the unit suite with evals.
- A second commentary path beside the production runner.
- Running the golden-set eval on every unit-test CI.

## Success signal

The unit suite passes on Node 22 and Vitest 5. After a commentary change, and on demand, a golden-set eval scores weekly notes with deterministic assertions. The default eval calls the live model and spends. A stored Tuesday note can be graded without regenerating it, and a fail is a health signal. The checker still decides what is stored. Eval software stays $0.
