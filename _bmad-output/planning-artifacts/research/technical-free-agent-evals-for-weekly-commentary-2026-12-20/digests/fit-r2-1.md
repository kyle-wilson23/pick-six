# Digest: fit-r2-1

Assistant: finalist fit. Accessed 2026-12-20. No winner.

## Snapshot
| Finalist | Deterministic + optional judge | Unpaid Vitest/npm/CI | Call production runner | Score stored notes | TS shape | Weekly-note limit |
| Promptfoo | Yes | CI via npx; Vitest-as-library mentioned | Custom TS provider | Yes, --model-outputs | CLI + YAML/JS + Node providers | Node-loadable provider |
| vitest-evals | Yes | Yes, Vitest | Custom/AI SDK harness | Undocumented | Vitest eval files + harnesses | Live-run oriented; 0.19.0 |
| DIY Vitest | DIY only; official AI SDK page is mocks | Yes | Possible in app tests | Not documented | ai/test + Vitest | Judges/health are custom |
| DeepEval TS beta | Judges yes on blog; TS deterministic metrics unconfirmed on current docs | Blog: npm + Vitest, no Confident account | yourLlmApp() in blog | Possible via supplied actualOutput | deepeval + Vitest toPass() | Docs 404 / Python-first / beta |
| Langfuse | Yes | Hobby/self-host free; CI needs Langfuse keys | Experiment task / Vitest wrapper | Yes, on ingested traces | SDK + UI evaluators | Tracing + platform; code evals cannot call models |

## Key claims
- Promptfoo assertions include deterministic checks and llm-rubric/g-eval. https://www.promptfoo.dev/docs/configuration/expected-outputs/ Promptfoo, last updated 2026-12-20, high
- Already-generated outputs can be graded with promptfoo eval --assertions and --model-outputs. same, high
- Custom JS/TS providers wrap any API via id() and callApi(). https://www.promptfoo.dev/docs/providers/custom-api/ high
- CI evals run with npx promptfoo@latest eval. https://www.promptfoo.dev/docs/integrations/ci-cd/ high
- vitest-evals runs the real app once, then scores with Vitest assertions and judges. https://vitest-evals.sentry.dev/ high
- Custom harnesses wrap a production service function. https://vitest-evals.sentry.dev/docs/harnesses/custom/ high
- AI SDK testing page is mocks, not golden commentary evals. https://ai-sdk.dev/docs/ai-sdk-core/testing high
- DeepEval TS getting-started URL 404. Blog 2026-08-12: beta, Vitest toPass(), no CONFIDENT_API_KEY required. medium
- Langfuse evaluates production traffic and experiments; code evaluators for deterministic checks; LLM-as-a-Judge for production. https://langfuse.com/docs/evaluation/overview high
- Langfuse code evaluators: no network, stdlib only, 2s limit. https://langfuse.com/docs/evaluation/evaluation-methods/code-evaluators high

## Gaps
- vitest-evals stored-note workflow undocumented
- DeepEval current docs Python-first
- Langfuse Hobby feature-table checkmarks lost in conversion
