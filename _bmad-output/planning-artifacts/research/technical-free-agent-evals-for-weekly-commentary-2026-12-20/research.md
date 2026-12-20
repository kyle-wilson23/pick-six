---
title: 'technical research: free agent evals for weekly commentary'
type: 'technical'
topic: 'free agent evals for weekly commentary'
decision: 'Choose a free eval approach for weekly commentary quality and health'
source: 'native run'
status: complete
preset: 'standard'
validation: 'normal'
claims_verified: 13
claims_unverified: 0
claims_overturned: 0
created: '2026-12-20'
updated: '2026-12-20'
---

# technical research: free agent evals for weekly commentary

**Decision this research serves:** Choose a free eval approach for weekly commentary quality and health.

## Executive summary

Use **vitest-evals** as the free eval runner, after this repo moves to Node 22 and Vitest 5. Keep the existing fact-checker. Put golden cases in the repo. Score each weekly note with deterministic assertions first. Add an LLM judge only for qualities a string check cannot count. After each Tuesday run, grade the stored note with the same assertions. That is the health loop. vitest-evals is Apache-2.0, runs as Vitest, and can wrap a production service function [10][11][12]. Its matcher can also score a raw stored value when judge context is supplied [10].

The original run picked Promptfoo Community because this repo was on Vitest 3 and `vitest-evals` `0.19.0` requires Vitest 5 [10]. That pick still holds if the Vitest pin stays. The follow-up changed the constraint: a Node 22 and Vitest 5 migration is acceptable. Under that constraint, vitest-evals is the better stack fit.

Three findings still drive the method. First, a product eval is a regression suite over your own failure modes, not a public model leaderboard [1][2][23]. Second, TypeScript evals belong next to the existing Vitest suite once the runner can host them [10][12]. Third, hosted dashboards can be $0 inside a free tier, but continuous monitoring, long retention, or a self-hosted stack add cost or ops that a once-a-week note does not need [4][15][17].

The largest caveat: no retrieved source evaluates a 0–3 sentence commentary list as a named task. The recommendation is a stack fit, not a measured quality gain. Judge scores also remain unstable even at temperature zero [21]. vitest-evals is still pre-1.0 [10].

## Landscape and maturity

An eval measures how often a probabilistic system meets a quality bar. A unit test expects the same exact result every time [1]. For a short structured note, schema, line count, and banned phrases stay unit-test-like. Wording, ranking, and “is this a good note?” need a scored set of cases, not one exact string [1][2].

Product Talk names four eval types: a golden dataset, code assertions, an LLM judge, and customer feedback. Use the cheapest check that can count the error [1]. Prefer binary pass/fail criteria. Validate a judge against human labels before it gates a release [2][3]. Offline evals catch regressions before a change ships. Production traces become the next golden cases [2][3].

The field is splitting model benchmarks from product evals. Public scores shortlist models. They do not certify a weekly note [23]. Evalite, a Vitest-native TypeScript eval tool, was archived on 2026-11-09 [9]. OpenAI’s hosted Evals product shut down on 2026-11-30 [19].

What fails later is maintenance, not the first green run. Golden sets drift. Easy sets stay near 95% and teach nothing. Judges disagree with themselves and with humans [21][2]. No retrieved page claims those pains were fixed by December 2026.

## Candidate screen

Hard gates were $0 software and hosting, TypeScript/Node or beside it, ability to score a short generated note, and no requirement to replace the fact-checker.

Finalists:

| Finalist | Why it stayed |
| --- | --- |
| Promptfoo Community | MIT, free forever, local/CI, judge optional, can wrap app code and grade stored outputs [4][6][7][25] |
| DIY Vitest + golden cases | Uses the runner already in the repo; AI SDK testing docs cover mocks, not quality evals [18] |
| vitest-evals | Apache-2.0, Vitest-native, AI SDK and custom harnesses [10][11][12] |
| DeepEval TypeScript | npm package, Vitest matcher, local runs without a Confident AI account [13][14] |
| Langfuse Hobby or self-host | $0 Hobby and free self-host; online and offline evals [15][16] |

Cuts: Evalite, archived [9]. OpenAI hosted Evals, shut down [19]. Promptfoo continuous monitoring, because that path is Enterprise [4]. Hosted platforms whose keep-using path is a capped free tier were screened in round 1 and not carried as finalists. AutoEvals stayed a scorer library, not a runner.

## Fit

Promptfoo can score a short note with deterministic assertions (`contains`, `regex`, `javascript`) and optional model-graded checks (`llm-rubric`, `g-eval`) [6]. A custom TypeScript provider can call an existing app function [7]. If the notes already exist, `promptfoo eval --assertions asserts.yaml --model-outputs outputs.json` grades them without regenerating [6]. CI is `npx promptfoo eval` with provider keys and a config file [8]. TypeScript providers load in Node, so Next.js aliases must also resolve from Node [7].

vitest-evals runs the real app once, then scores with Vitest assertions and judges [11][12]. Custom harnesses wrap a production service function [12]. The npm package `0.19.0` requires `vitest >=5 <6`, `ai >=4 <7`, and `zod >=3 <5` [10]. This repo currently depends on `vitest ^3.2.4`. That is a project constraint, not a vendor claim. Docs recommend a separate eval command and config so unit tests stay separate [28]. The package README says the matcher also accepts raw values and synthetic judge context, which is enough to score a stored note without regenerating it [10]. Vitest 5 requires Node.js >= 22.12.0 and Vite >= 6.4.0 [29].

DIY Vitest can import app code and assert on outputs. The official AI SDK testing page is mock providers for deterministic unit tests [18]. Goldens, judges, reports, and health scoring would be custom.

DeepEval TypeScript runs as Vitest, accepts a supplied `actualOutput`, and includes `ExactMatchMetric` and `PatternMatchMetric` with no LLM [14]. The TypeScript SDK was announced as beta on 2026-08-12 [13]. The npm README still says Python is the most complete implementation [14]. Peer dependency `ai >=7.0.93 <8` does not match this repo’s current `ai ^6.0.332` if the AI SDK integration is used [14]. Default judge is OpenAI via `OPENAI_API_KEY` [14].

Langfuse scores production traffic and experiments. Code evaluators handle deterministic checks. LLM-as-judge scores production observations [16]. Code evaluators run without network egress and must finish within 2 seconds, so they cannot call the commentary runner or a judge model [24].

## Cost, lock-in, and health

All five finalists can keep software at $0. DeepEval metrics judge with OpenAI by default and need `OPENAI_API_KEY` [14]. Langfuse LLM-as-judge needs an LLM connection [26]. Promptfoo, vitest-evals, DIY Vitest, and DeepEval keep cases in the repo. Langfuse lists datasets as a product feature on its pricing page [15].

Langfuse Hobby is free, no credit card, 50k units/month, 30 days of data access, 2 users, 2 alerts [15]. Self-host is free software and needs Web, Worker, Postgres, ClickHouse, Redis/Valkey, and S3/blob storage [17]. Promptfoo Community includes CI. Continuous monitoring is Enterprise [4]. One weekly note is tiny against Langfuse Hobby’s unit cap. Hobby data access is 30 days; older data remains stored and becomes viewable after an upgrade [15].

The cheapest credible health loop on this evidence is: store the Tuesday note, then run the same offline assertions against that stored text. Langfuse documents production evaluation as a way to track trends [16][22]. Its LLM-as-judge FAQ says a typical evaluation costs $0.01–$0.10 per assessment [26]. No retrieved page sizes that cost for one note a week.

Promptfoo’s March 2026 post says it agreed to be acquired by OpenAI and will remain open source; closing was subject to customary conditions [20]. The LICENSE file is MIT [25]. vitest-evals is pre-1.0 [10]. DeepEval TypeScript’s last npm publish in this run was 2026-11-11 [14].

## Decision matrix

Scores are 1–5. Weights are the approved frame. A higher total is better. Re-weight if health dashboards matter more than staying inside the current test runner.

Original scores, under the current Vitest 3 pin:

| Criterion | Weight | Promptfoo | DIY Vitest | vitest-evals | Langfuse | DeepEval TS |
| --- | --- | --- | --- | --- | --- | --- |
| Regression catch | 30 | 5 | 4 | 5 | 4 | 4 |
| Production-note health | 20 | 3 | 3 | 2 | 5 | 3 |
| Vitest / CI fit | 20 | 4 | 5 | 2 | 3 | 3 |
| Near-$0 eval-run cost | 15 | 5 | 5 | 5 | 3 | 4 |
| Solo-maintainer ops | 15 | 4 | 3 | 4 | 2 | 3 |
| Weighted total | 100 | **4.25** | 4.00 | 3.65 | 3.55 | 3.45 |

vitest-evals lost Vitest fit because `0.19.0` requires Vitest 5 and this repo is on Vitest 3 [10]. DeepEval loses fit if the AI SDK integration is required, because its peer range starts at AI SDK 7 [14]. Langfuse wins health and loses ops and lock-in [15][17].

Follow-up scores, if the repo migrates to Node 22 and Vitest 5, and the stored-note loop is written as Vitest tests:

| Criterion | Weight | Promptfoo | DIY Vitest | vitest-evals | Langfuse | DeepEval TS |
| --- | --- | --- | --- | --- | --- | --- |
| Regression catch | 30 | 5 | 4 | 5 | 4 | 4 |
| Production-note health | 20 | 3 | 3 | 3 | 5 | 3 |
| Vitest / CI fit | 20 | 4 | 5 | 5 | 3 | 3 |
| Near-$0 eval-run cost | 15 | 5 | 5 | 5 | 3 | 4 |
| Solo-maintainer ops | 15 | 4 | 3 | 4 | 2 | 3 |
| Weighted total | 100 | 4.25 | 4.00 | **4.45** | 3.55 | 3.45 |

vitest-evals health rises from 2 to 3 because a stored note can be scored as a raw value with supplied judge context, or with ordinary assertions [10]. Vitest/CI fit rises from 2 to 5 once the Vitest 5 peer is met [10][29]. Promptfoo still documents `--model-outputs` for already-generated notes [6], and its install docs require Node 22.22.2+ or 24.15.0+ [30].

## Cross-dimension

The quality literature and the free-tool screen point at the same first build: code checks, a small golden set grown from real weekly notes, and a judge only where a human would still have to read the sentence [1][2][3][6]. The health requirement does not force a platform. Promptfoo can grade stored outputs [6]. vitest-evals can score a raw stored value when context is supplied [10]. Langfuse is the stronger charting tool and the heavier one [15][17].

Under the original Vitest 3 pin, Promptfoo won and vitest-evals lost on runner fit [10]. After an accepted Node 22 and Vitest 5 migration, vitest-evals wins on the same weights. DIY Vitest remains the fallback if a harness package is unacceptable.

## Recommendations

1. Adopt vitest-evals as the eval runner, after migrating this repo to Node 22 and Vitest 5. Keep the checker. Start with deterministic assertions that encode known bad notes. Confidence high on license, Vitest peer range, and custom harnesses [10][12][29]. Confidence medium that this improves weekly-note quality, because no source measured that task.
2. Store golden cases as repo files: input book or fixture, expected pass/fail rules, and the failure mode name. Grow the set from production notes that a human marked bad [3].
3. After each Tuesday run, grade the stored note with the same assertions. Treat a fail as a health signal. Write that loop as Vitest tests that load the stored text. Do not add Langfuse or a paid monitor for the first slice [10][15].
4. Add an LLM judge only for a named subjective failure, after comparing it with human labels [2][21]. OpenRouter’s golden-dataset guide says to use a different model as the judge than the model under test [27].
5. Pin `vitest-evals` at an exact version. It is still `0.19.0` [10]. Keep cases and assertions in repo files, so leaving the package is a runner swap.
6. Runner-up: Promptfoo Community, if the Vitest 5 migration is later declined, or if a comparison UI and documented `--model-outputs` CLI matter more than staying inside Vitest [4][5][6][25].
7. Second runner-up: DIY Vitest, if a harness package is unacceptable.
8. Strongest argument against vitest-evals: it is pre-1.0, and stored-note health is a loop we write rather than a documented `--model-outputs` command [6][10]. The hedge is the same as before: cases stay in repo files.
9. This feeds a later spec: the Vitest 5 prerequisite, eval cases, pass rules, when the suite runs, the stored-note health loop, and that the checker stays. It does not change the commentary model or the checker contract.

## Open questions

- Whether Langfuse Hobby export is enough to keep season-long scores after 30 days.
- DeepEval TypeScript’s current beta label on a December 2026 docs page. The August blog is the explicit source [13].
- A measured judge agreement rate on this league’s notes. Until that exists, a judge should not fail a release by itself.

## Resolved after this report

These answers landed while writing the eval spec on 2026-12-20. They do not change the runner pick.

- Production commentary model is `gpt-4.1-mini`. The last two runs used 300,000 to 600,000 input tokens and 2,000 to 4,700 output tokens. At Gateway list price $0.40 / $1.60 per million, one live run is about $0.12 to $0.25.
- A static scan of the 172-file Vitest suite found no nested `vi.mock` / `vi.hoisted` and no truly unawaited `.resolves` / `.rejects`. Local Node is still v20.19.0. `clearMocks` defaulting to true is the remaining suite risk. The exact fail count is known only after the suite runs on Vitest 5 [29].
- Product Talk and LangChain require human calibration of a judge and name no numeric agreement bar. This league has no labeled notes, so no numeric bar is set.

## Source appendix

|  | Source | Publisher | Pub date | Accessed | Confidence |
| --- | --- | --- | --- | --- | --- |
| [1] | [AI evals](https://www.producttalk.org/ai-evals/) | Product Talk | 2026-09-02 | 2026-12-20 | high |
| [2] | [How to test LLMs and AI agents](https://www.langchain.com/resources/llm-testing) | LangChain | 2026-10-27 | 2026-12-20 | high |
| [3] | [Golden dataset evaluation](https://langfuse.com/resources/engineering/golden-dataset-evaluation) | Langfuse | undated | 2026-12-20 | high |
| [4] | [Promptfoo pricing](https://www.promptfoo.dev/pricing/) | Promptfoo | undated, © 2026 | 2026-12-20 | high |
| [5] | [Promptfoo intro](https://www.promptfoo.dev/docs/intro/) | Promptfoo | 2026-12-20 | 2026-12-20 | high |
| [6] | [Promptfoo expected outputs](https://www.promptfoo.dev/docs/configuration/expected-outputs/) | Promptfoo | 2026-12-20 | 2026-12-20 | high |
| [7] | [Promptfoo custom API provider](https://www.promptfoo.dev/docs/providers/custom-api/) | Promptfoo | 2026-12-20 | 2026-12-20 | high |
| [8] | [Promptfoo CI/CD](https://www.promptfoo.dev/docs/integrations/ci-cd/) | Promptfoo | 2026-12-20 | 2026-12-20 | high |
| [9] | [Evalite repository](https://github.com/mattpocock/evalite) | Matt Pocock / GitHub | deprecation 2026-11-09 | 2026-12-20 | high |
| [10] | [vitest-evals on npm](https://www.npmjs.com/package/vitest-evals) | Sentry / npm | 2026-12-01 | 2026-12-20 | high |
| [11] | [vitest-evals AI SDK harness](https://vitest-evals.sentry.dev/docs/harnesses/ai-sdk/) | Sentry | undated | 2026-12-20 | high |
| [12] | [vitest-evals custom harness](https://vitest-evals.sentry.dev/docs/harnesses/custom/) | Sentry | undated | 2026-12-20 | high |
| [13] | [DeepEval for TypeScript](https://deepeval.com/blog/introducing-deepeval-typescript) | Confident AI | 2026-08-12 | 2026-12-20 | medium |
| [14] | [deepeval on npm](https://www.npmjs.com/package/deepeval) | Confident AI / npm | 2026-11-11 | 2026-12-20 | high |
| [15] | [Langfuse pricing](https://langfuse.com/pricing) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [16] | [Langfuse evaluation overview](https://langfuse.com/docs/evaluation/overview) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [17] | [Self-host Langfuse](https://langfuse.com/docs/deployment/self-host) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [18] | [AI SDK testing](https://ai-sdk.dev/docs/ai-sdk-core/testing) | Vercel | undated | 2026-12-20 | high |
| [19] | [OpenAI Evals guide](https://developers.openai.com/api/docs/guides/evals) | OpenAI | undated | 2026-12-20 | high |
| [20] | [Promptfoo joining OpenAI](https://www.promptfoo.dev/blog/promptfoo-joining-openai/) | Promptfoo | 2026-03-09 | 2026-12-20 | high |
| [21] | [Judge reliability audit](https://aclanthology.org/2026.aacl-long.207/) | ACL Anthology | 2026-11 | 2026-12-20 | high for the abstract |
| [22] | [Evaluate production traffic](https://langfuse.com/docs/evaluation/get-started/evaluate-production-traffic) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [23] | [Evals in 2026](https://pengandy.com/blog/2026/evals/) | pengandy.com | 2026-11 | 2026-12-20 | medium |
| [24] | [Langfuse code evaluators](https://langfuse.com/docs/evaluation/evaluation-methods/code-evaluators) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [25] | [Promptfoo LICENSE](https://raw.githubusercontent.com/promptfoo/promptfoo/main/LICENSE) | Promptfoo / GitHub | Copyright 2025 | 2026-12-20 | high |
| [26] | [Langfuse LLM-as-a-judge](https://langfuse.com/docs/evaluation/evaluation-methods/llm-as-a-judge) | Langfuse / ClickHouse | undated | 2026-12-20 | high |
| [27] | [Golden eval dataset from production traffic](https://openrouter.ai/blog/tutorials/building-a-golden-eval-dataset-from-production-traffic/) | OpenRouter | 2026-09-30 | 2026-12-20 | medium |
| [28] | [vitest-evals getting started](https://vitest-evals.sentry.dev/docs) | Sentry | undated | 2026-12-20 | high |
| [29] | [Migrating to Vitest 5.0](https://vitest.dev/guide/migration.md) | Vitest | undated | 2026-12-20 | high |
| [30] | [Promptfoo installation](https://www.promptfoo.dev/docs/installation/) | Promptfoo | 2026-12-20 | 2026-12-20 | high |

## Staleness map

`recon_kit.py staleness`, run for 2026-12-20, uses 3 months for pricing and landscape, 1 month for compatibility, and 6 months for ecosystem. One compatibility claim is already stale: DeepEval’s npm page was last published 2026-11-11, so the AI SDK peer range should be re-read before anyone adopts DeepEval. Other compatibility claims, including the Vitest 5 and vitest-evals peer ranges, re-check on 2027-01-01. Pricing re-checks on 2027-03-01. Landscape re-checks on 2027-02-01. A selection report older than two quarters should be refreshed before anyone acts on it. This one dates from 2026-12-20, so that horizon is June 2027. The earliest re-check is 2026-12-01.
