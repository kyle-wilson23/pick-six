# Digest: candidates-r1-2

Assistant: candidate screen. Accessed 2026-12-20. Source cap reached. Several GitHub README fetches returned empty bodies.

Hard gates: G1 $0 keep; G2 TypeScript/Node or beside it; G3 score generated text; G4 keep existing fact-checker.

## Proposed finalists (not ranked)
1. Promptfoo — Node, MIT, local/CI, judge optional, $0 Community.
2. vitest-evals — Vitest-native TypeScript; judge optional. License from secondary + official harness docs.
3. DIY Vitest + golden cases + optional judge.
4. AutoEvals — scorer library beside Vitest, not a full runner.
5. DeepEval npm package — only if TypeScript/Vitest package confirmed on an official page.

Langfuse self-host held out of shortlist because weekly 0-3 sentence scoring does not need a server.

## Cuts
- Evalite: archived 2026-11-09, unmaintained.
- OpenAI hosted Evals: shut down 2026-11-30.
- OpenAI Evals OSS: Python, maintenance-only.
- Braintrust platform: hosted account; $0 only inside Starter caps.
- LangSmith: hosted account; 5k traces then PAYG; self-host Enterprise.
- openevals CI path: documented CI needs LangSmith.
- Langfuse as first eval runner: needs a server.
- Arize AX: hosted SaaS.
- Phoenix: ELv2, platform-shaped, TS unverified.
- W&B Weave: self-host needs commercial license on retrieved comparison.
- Vercel AI SDK as eval product: official testing docs are mocks.

## Findings

- claim: Promptfoo LICENSE is MIT; Community plan is Free Forever, all LLM evaluation features, run locally or self-host.
  source: https://github.com/promptfoo/promptfoo/blob/main/LICENSE ; https://www.promptfoo.dev/pricing/
  publisher: Promptfoo
  pub_date: pricing © 2026
  accessed: 2026-12-20
  confidence: high
  class: license | pricing

- claim: Promptfoo is now part of OpenAI. Promptfoo remains open source and MIT licensed. Evals run 100% locally.
  source: https://github.com/promptfoo/promptfoo/
  publisher: Promptfoo / GitHub
  pub_date: unverified
  accessed: 2026-12-20
  confidence: high
  class: license | compatibility

- claim: Promptfoo can score text with deterministic assertions; judge is optional. Node 22.22+.
  source: https://www.evalshift.dev/blog/promptfoo-vs-deepeval
  publisher: EvalShift
  pub_date: 2026-11-11
  accessed: 2026-12-20
  confidence: medium
  class: capability | compatibility

- claim: Evalite LICENSE MIT. Repo archived. README: Evalite is no longer maintained. Recommended replacement Langfuse, which needs a server.
  source: https://github.com/mattpocock/evalite/
  publisher: Matt Pocock / GitHub
  pub_date: deprecation PR merged 2026-11-09
  accessed: 2026-12-20
  confidence: high
  class: license | other

- claim: vitest-evals is Apache-2.0, TypeScript, 0.18.1 on 2026-11-07; evals as Vitest tests; no default judge model. AI SDK harness docs: describeEval, createJudge, expect(result.output).
  source: https://www.evalshift.dev/blog/open-source-llm-evaluation-frameworks ; https://vitest-evals.sentry.dev/docs/harnesses/ai-sdk/
  publisher: EvalShift; Sentry vitest-evals docs
  pub_date: EvalShift 2026-11-09; harness docs undated
  accessed: 2026-12-20
  confidence: medium (LICENSE file not retrieved)
  class: license | compatibility | capability

- claim: Cookbook shows Vitest eval files, golden JSON cases, banned-phrase code checks, optional LLM judge. AI SDK Testing docs provide MockLanguageModelV4 for deterministic unit tests.
  source: https://www.aievals.co/cookbook/typescript-eval-with-vercel-ai-sdk ; https://ai-sdk.dev/docs/ai-sdk-core/testing
  publisher: AI Evals; Vercel
  pub_date: cookbook 2026-11-07; AI SDK docs undated
  accessed: 2026-12-20
  confidence: high for AI SDK mocks; medium for DIY as a complete eval approach
  class: capability | compatibility

- claim: DeepEval Apache-2.0 library; almost all metrics LLM-as-judge; Nov 2026 comparison claims a TypeScript package on npm.
  source: https://www.evalshift.dev/blog/open-source-llm-evaluation-frameworks
  publisher: EvalShift
  pub_date: 2026-11-09
  accessed: 2026-12-20
  confidence: medium for Python/license; low-medium for TS package
  class: license | compatibility | capability

- claim: Langfuse Hobby Free, no credit card, 50k units/month, 30 days, 2 users; evaluation and LLM-as-judge listed. FAQ: you can self-host Langfuse for free.
  source: https://langfuse.com/pricing
  publisher: Langfuse
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing | capability

- claim: Braintrust Starter $0/month, 10 credits, 1 GB processed data, 10k scores, 14-day retention. Pro $249/month.
  source: https://www.braintrust.dev/pricing
  publisher: Braintrust
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: AutoEvals MIT, Python and TypeScript; README allegedly routes judge requests through Braintrust gateway unless OPENAI_BASE_URL is set.
  source: https://www.evalshift.dev/blog/open-source-llm-evaluation-frameworks
  publisher: EvalShift
  pub_date: 2026-11-09
  accessed: 2026-12-20
  confidence: medium
  class: license | capability

- claim: LangSmith Developer $0/seat, 1 seat, 5k base traces/month then PAYG. Pricing page also shows Free for new users until 12/31.
  source: https://www.langchain.com/pricing
  publisher: LangChain
  pub_date: undated
  accessed: 2026-12-20
  confidence: medium-high
  class: pricing

- claim: OpenAI hosted Evals platform read-only 2026-10-31, shut down 2026-11-30; migration guide recommends Promptfoo.
  source: https://www.aievals.co/tools/openai-evals
  publisher: AI Evals
  pub_date: review verified 2026-12-03
  accessed: 2026-12-20
  confidence: medium-high
  class: pricing | other

## Could not confirm
- Official LICENSE files for vitest-evals, DeepEval, AutoEvals, Langfuse, Phoenix, Weave, Vitest.
- DeepEval TypeScript package existence on an official page.
- AutoEvals TypeScript API and default judge routing.
- Promptfoo official assertion docs content.
