# Digest: hosted-r1-3

Assistant: hosted platforms vs self-host. Accessed 2026-12-20. 8 vendor pages.

Hard gate: software and hosting stay at $0.

## Table

| product | free-tier reality | self-host free? | production monitoring? | hard-gate | source |
| Langfuse Cloud Hobby | $0, 50k units/mo, 2 users, 30-day access. Online and offline evals, LLM-as-judge, 2 alerts. | Yes per FAQ | Yes | Pass within Hobby limits | https://langfuse.com/pricing |
| Braintrust Starter | $0, 10 credits, 1 GB, 10k scores, 14-day retention | Not free; on-prem Enterprise | Partial; custom charts Pro | Pass for Starter usage | https://www.braintrust.dev/pricing |
| LangSmith Developer | $0/seat, 5k traces then PAYG. Page says Free for new users until 12/31 | No; Enterprise | Monitoring listed; Tuned Evaluators N/A on Developer | Fail/unverified if 12/31 is expiry | https://www.langchain.com/pricing |
| Arize AX Free | $0, 25k spans/mo, 15-day retention, unlimited evals | AX self-host Enterprise only | Yes, online evals unlimited | Pass within Free limits | https://arize.com/pricing/ |
| Phoenix self-host | Free to self-host, no license fees, no usage limits | Yes | Tracing + evals; production monitors wording not on page | Pass for software cost | https://arize.com/docs/phoenix/self-hosting |
| Promptfoo Community | Free Forever. All LLM evaluation features. CI/CD checked. | Yes | Offline/CI yes. Continuous monitoring is Enterprise. | Pass for offline/CI. Fail if continuous production monitoring required. | https://www.promptfoo.dev/pricing/ |
| Confident AI Free | Forever $0. 5 test runs/week. CI evals. | Unverified | Online evals on live traffic is Starter $200/mo | Pass offline/CI. Fail live-traffic online evals. | https://www.confident-ai.com/pricing |
| Helicone Hobby | Free. 10k requests/mo, 7-day retention | On-prem Enterprise | Request monitoring; alerts Pro | Conditional | https://www.helicone.ai/pricing |

## Findings

- claim: Langfuse Cloud Hobby is free, no credit card, 50k units/month, 30 days data access, 2 users. Evaluation (online and offline), datasets, LLM-as-judge, 2 alerts.
  source: https://langfuse.com/pricing
  publisher: Langfuse
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: Langfuse FAQ: Yes, Langfuse is open source and you can self-host Langfuse for free.
  source: https://langfuse.com/pricing
  publisher: Langfuse
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: Promptfoo Community: all LLM evaluation features; run locally or self-host. Enterprise: continuous monitoring, team sharing, Promptfoo API, managed cloud.
  source: https://www.promptfoo.dev/pricing/
  publisher: Promptfoo
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: Confident AI Free includes CI/CD evals. Online evals on live traffic and real-time alerting are Starter ($200/month).
  source: https://www.confident-ai.com/pricing
  publisher: Confident AI
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: Arize AX Free includes unlimited online evals on traces/spans and unlimited offline evals, with 15-day retention. Custom code evaluators not included on Free.
  source: https://arize.com/pricing/
  publisher: Arize AI
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pricing

- claim: Phoenix is free to self-host with no feature limitations. No license fees, no usage limits, no feature gates.
  source: https://arize.com/docs/phoenix/self-hosting
  publisher: Arize AI
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: capability

## Could not confirm
- LangSmith Developer remains free after 12/31.
- Infra cost of self-hosting Phoenix or Langfuse.
- W&B Weave, Vercel, Humanloop, Patronus pricing pages not fetched.
- Judge-call billing on vendor-hosted models.
