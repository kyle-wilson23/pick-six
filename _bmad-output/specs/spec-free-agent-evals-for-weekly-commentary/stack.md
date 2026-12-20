# Eval stack

Pick: **vitest-evals**, after this repo moves to Node 22 and Vitest 5. Apache-2.0. Runs as Vitest. Can wrap a production service function. The matcher can score a raw stored value when judge context is supplied.

Runner-up: **Promptfoo Community**, if the Node 22 and Vitest 5 migration is later declined, or if a comparison UI and documented `--model-outputs` CLI matter more than staying inside Vitest. MIT. Free forever. Continuous monitoring is Enterprise.

Second runner-up: **DIY Vitest**, if a harness package is unacceptable. Goldens, judges, reports, and health scoring would be custom.

Not in the first slice: Langfuse Hobby or self-host (stronger health charts, heavier ops, 30-day Hobby data access). DeepEval TypeScript (beta, Python-first docs, AI SDK peer starts at 7). Evalite (archived 2026-11-09). OpenAI hosted Evals (shut down 2026-11-30).

## Pins and peers

- Pin `vitest-evals` at an exact version. Current researched version is `0.19.0`.
- `vitest-evals` `0.19.0` peers `vitest >=5 <6`, `ai >=4 <7`, and `zod >=3 <5`.
- Vitest 5.0 requires Vite >= 6.4.0 and Node.js >= 22.12.0. `vite` is a required peer.
- Docs recommend a separate eval command and `vitest.evals.config.ts`.
- This repo today: `vitest ^3.2.4`, `ai ^6.0.332`, `zod ^4.3.6`, `@types/node ^20`, no direct `vite` dependency, local Node v20.19.0, 172 `*.test.{ts,tsx}` files.

## Vitest 5 migration scan

Static scan of the 172 test files on 2026-12-20:

- Nested `vi.mock` / `vi.hoisted`: none.
- Truly unawaited `.resolves` / `.rejects`: none. Four multiline `await expect(...).rejects` sites are already awaited.
- `clearMocks` default `true` is the remaining suite risk. 15 files assert mock calls without a `beforeEach` reset.
- Exact fail count is known only after the suite runs on Vitest 5.
- Local Node is still v20.19.0. `@types/node` is still `^20`. There is no direct `vite` dependency.

## Production model and spend

- Production commentary model: `gpt-4.1-mini`. Gateway model id: `openai/gpt-4.1-mini`.
- Last two runs: 300,000 to 600,000 input tokens, 2,000 to 4,700 output tokens.
- Gateway list price used for the estimate: $0.40 / $1.60 per million tokens. One live run is about $0.12 to $0.25.
- Golden-set default is a live model run that spends. Fixture mode is configurable and does not call the model.
- A live golden set of N cases is about N times one run, unless cases share a run.

## When the eval runs

- After a commentary change, including a `bmad-build` run that touches commentary. Repo context and the post-change testing rule carry that agent instruction.
- On demand.
- Not on every unit-test CI.

## Vitest 5 migration notes that bend the suite

- `clearMocks` defaults to true.
- Nested `vi.mock` / `vi.hoisted` throw.
- Unawaited `.resolves` / `.rejects` fail the test.

## Health loop

Store the Tuesday note. Grade that stored text with the same offline assertions. Write the loop as Vitest tests that load the stored text. Do not add Langfuse or a paid monitor for the first slice.

## Hedge

Cases and assertions stay in repo files. Leaving `vitest-evals` is a runner swap. Strongest argument against the pick: it is pre-1.0, and stored-note health is a loop this repo writes rather than a documented `--model-outputs` command.

## Confidence

High on license, Vitest peer range, and custom harnesses. Medium that this improves weekly-note quality: no retrieved source measured a 0–3 sentence commentary list. Judge scores remain unstable even at temperature zero.
