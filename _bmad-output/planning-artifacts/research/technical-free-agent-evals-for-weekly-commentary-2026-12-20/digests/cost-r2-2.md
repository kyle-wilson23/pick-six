# Digest: cost-r2-2

Assistant: cost, lock-in, ecosystem. Accessed 2026-12-20. No winner.

## Table
| Finalist | Software/hosting | Judge tokens | Self-host | Case storage | 2026 risk |
| Promptfoo | Free forever; MIT | Extra; provider keys | Local CLI | Repo YAML/CSV/JSON | OpenAI acquisition 2026-03-09; still MIT |
| vitest-evals | Apache-2.0 | Extra | Local Vitest | Repo TS tests | Pre-1.0 0.19.0; GitHub tagged non-production |
| DIY Vitest | Vitest MIT | Extra only if judge added | Existing runner | Repo TS/JSON | Lowest vendor risk |
| DeepEval TS | Apache-2.0; Confident AI optional | Extra; OPENAI_API_KEY | Local npm/Vitest | Repo TS; optional cloud | TS beta; npm 2026-11-11 |
| Langfuse | Hobby $0; OSS self-host $0 | Extra | Self-host: Web, Worker, Postgres, ClickHouse, Redis, S3 | Datasets in Langfuse store | ClickHouse-owned; MIT + EE |

## Key claims
- Promptfoo Community Free Forever, all LLM evaluation features. https://www.promptfoo.dev/pricing/ high
- Promptfoo MIT. npm promptfoo@0.128.0; LICENSE MIT. high
- Promptfoo latest release 0.128.0 on 2026-12-13; 28,655 stars. GitHub API high
- Promptfoo acquired by OpenAI 2026-03-09; remains open source. https://www.promptfoo.dev/blog/promptfoo-joining-openai/ high
- vitest-evals Apache-2.0, 0.19.0 published 2026-12-01, 271,409 weekly downloads. npm high
- getsentry/vitest-evals 372 stars; tagged non-production since 2026-05-22; peer dep vitest >=5 <6. GitHub API high
- Vitest MIT, v5.1.2. npm high
- DeepEval Apache-2.0. LICENSE.md high
- DeepEval TS npm 0.9.26 published 2026-11-11. npm high
- DeepEval TS announced beta 2026-08-12. https://deepeval.com/blog/introducing-deepeval-typescript medium for still-beta in Dec
- Langfuse Hobby Free: 50k units/month, 30 days, 2 users. https://langfuse.com/pricing high
- Langfuse self-host needs Web, Worker, Postgres, ClickHouse, Redis/Valkey, S3. https://langfuse.com/docs/deployment/self-host high
- Langfuse LLM-as-judge typical cost $0.01-0.10 per assessment. docs high
- Langfuse datasets stored in Langfuse UI/SDK. high
- Evalite archived. GitHub API high

## Gaps
- Star counts are snapshots
- DeepEval still-beta in December not confirmed on a December docs page
