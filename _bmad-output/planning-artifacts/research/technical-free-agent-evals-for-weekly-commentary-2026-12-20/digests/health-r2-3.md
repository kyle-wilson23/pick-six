# Digest: health-r2-3

Assistant: production health monitoring. Accessed 2026-12-20. No winner.

## Answers
1. Docs split online scoring of production traffic vs offline experiments. Code evaluators near-zero cost; judges cost money; sampling controls spend.
2. Langfuse Hobby can score production traces weekly after instrumentation. Limits: 50k units/month, 30-day data access, 2 alerts. One weekly note is tiny vs 50k units. 30-day access is the binding constraint for multi-month charts.
3. Promptfoo can score stored outputs via --model-outputs. DeepEval LLMTestCase takes actual_output. Vitest can score fixtures if you write the tests. vitest-evals is live-run oriented.
4. Cheapest credible loop for a weekly note is not computed by any fetched page. Offline scores are the usual release gate; online scores are noisier.
5. Langfuse: typical judge $0.01-0.10 per assessment. Online evals have no ground truth. No page sizes a once-a-week job.

## Key claims
- Langfuse evaluates production traffic and experiments. https://langfuse.com/docs/evaluation/overview high
- Hobby: 50k units, 30 days, 2 users, 2 alerts. https://langfuse.com/pricing high
- Production evaluation: evaluator, rule, sampling; online evaluators score recorded data without re-running the app. https://langfuse.com/docs/evaluation/get-started/evaluate-production-traffic high
- Code evaluators near-zero cost; LLM-as-judge low cost; typical $0.01-0.10. https://langfuse.com/blog/2025-11-12-evals updated July 2026; cost figure medium
- Golden datasets grow from production traces; drift visible when experiment scores stay strong while production weakens. https://langfuse.com/resources/engineering/golden-dataset-evaluation high
- Promptfoo grades existing outputs with --model-outputs. https://www.promptfoo.dev/docs/configuration/expected-outputs/ high

## Gaps
- No page sizes n=1 weekly note
- Hobby 30-day access vs season-long charts
- Self-host Langfuse eval/alert/retention parity not confirmed
