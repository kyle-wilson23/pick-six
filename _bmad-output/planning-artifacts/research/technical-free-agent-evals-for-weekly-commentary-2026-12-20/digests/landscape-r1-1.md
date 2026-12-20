# Digest: landscape-r1-1

Assistant: landscape. Accessed 2026-12-20. 8 sources. No winner.

## Findings

- claim: An eval measures how often a probabilistic system meets a defined quality bar; a unit test expects the same exact result every time.
  source: https://www.producttalk.org/ai-evals/
  publisher: Product Talk (Teresa Torres)
  pub_date: 2026-09-02
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Unit tests still cover deterministic pieces. Model-dependent behavior is better checked with a single-step eval: run the function, score the output, fail below a threshold. Deterministic checks fit JSON validity; judgment checks fit an LLM judge or human review.
  source: https://www.langchain.com/resources/llm-testing
  publisher: LangChain
  pub_date: 2026-10-27
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Product evals grade a product's own traces against its own failure modes. Public model benchmarks answer a different question.
  source: https://pengandy.com/blog/2026/evals/
  publisher: pengandy.com (Andy Peng)
  pub_date: 2026-11
  accessed: 2026-12-20
  confidence: medium
  class: landscape

- claim: A golden eval dataset is a regression suite for behavior, not code. Start from production traces; version the set; pin dataset version when comparing runs.
  source: https://openrouter.ai/blog/tutorials/building-a-golden-eval-dataset-from-production-traffic/
  publisher: OpenRouter
  pub_date: 2026-09-30
  accessed: 2026-12-20
  confidence: medium
  class: pattern

- claim: Golden-dataset evals work well when inputs and outputs are small and there is one correct answer; they work poorly when many outputs are correct.
  source: https://www.producttalk.org/ai-evals/
  publisher: Product Talk
  pub_date: 2026-09-02
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Four product-team eval types: golden dataset, code assertion, LLM-as-judge, customer feedback. Prefer the cheapest check that can count the error.
  source: https://www.producttalk.org/ai-evals/
  publisher: Product Talk
  pub_date: 2026-09-02
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Current product-testing stack: offline evals on curated datasets before release; online evals on production traces after deploy; production failures become regression cases. Validate judge scores against human-reviewed examples before using them as a release gate.
  source: https://www.langchain.com/resources/llm-testing
  publisher: LangChain
  pub_date: 2026-10-27
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Golden datasets: curated inputs with reviewed expected outputs or pass criteria; start from production traces; keep a small PR-gate subset and a larger nightly/release set. Items checked only by reference-free evaluators need no expected output.
  source: https://langfuse.com/resources/engineering/golden-dataset-evaluation
  publisher: Langfuse
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pattern

- claim: Build the golden set from production traffic; add expected outputs as a rubric more often than a single string; prefer binary MET/UNMET criteria; use a different model as judge than the model under test.
  source: https://openrouter.ai/blog/tutorials/building-a-golden-eval-dataset-from-production-traffic/
  publisher: OpenRouter
  pub_date: 2026-09-30
  accessed: 2026-12-20
  confidence: medium
  class: pattern

- claim: Product-eval loop: read traces first, code failure modes, then measure with code checks where deterministic and one binary LLM judge per subjective failure mode. A 1-5 helpfulness score is hard to act on.
  source: https://pengandy.com/blog/2026/evals/
  publisher: pengandy.com
  pub_date: 2026-11
  accessed: 2026-12-20
  confidence: medium
  class: pattern

- claim: Best practice converging on: code checks first; binary criteria; validate the grader; keep capability vs regression evals separate; turn production failures into regression cases.
  source: https://pengandy.com/blog/2026/evals/ ; https://www.langchain.com/resources/llm-testing ; https://www.producttalk.org/ai-evals/
  publisher: multiple
  pub_date: 2026-09 to 2026-11
  accessed: 2026-12-20
  confidence: medium-high
  class: landscape

- claim: Eval platforms named: Braintrust, Langfuse, Arize, LangSmith, Galileo, Patronus, W&B Weave. Open-source alternatives named: Langfuse, Promptfoo, Harbor, Hurdle, UK AISI Inspect, EleutherAI lm-evaluation-harness.
  source: https://pengandy.com/blog/2026/evals/
  publisher: pengandy.com
  pub_date: 2026-11
  accessed: 2026-12-20
  confidence: medium
  class: landscape

- claim: Keeping a golden dataset representative for six months while prompts, models, and users change is the part most teams get wrong. Dataset drift shows up as strong offline scores plus weakening production signals.
  source: https://langfuse.com/resources/engineering/golden-dataset-evaluation
  publisher: Langfuse
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: pain

- claim: LLM judges: verdicts change across identical replications at temperature zero; position-order swaps flip the majority of verdicts on challenging tasks.
  source: https://aclanthology.org/2026.aacl-long.207/
  publisher: ACL Anthology
  pub_date: 2026-11
  accessed: 2026-12-20
  confidence: high for the abstract
  class: pain

- claim: LLM judges vary, so scores need checking against human-reviewed examples before a release decision. Compare failure rates across repeats.
  source: https://www.langchain.com/resources/llm-testing
  publisher: LangChain
  pub_date: 2026-10-27
  accessed: 2026-12-20
  confidence: high
  class: pain

- claim: After a year running evals: aligning auto raters with human raters took substantial effort; eval sets that are too easy report good numbers that fail with real users.
  source: https://www.chotu.me/posts/a-year-of-evals/
  publisher: chotu.me
  pub_date: 2026-01-15
  accessed: 2026-12-20
  confidence: medium
  class: pain

## Leads
- Anthropic evals posts; Hamel/Shankar evals book; Langfuse CI guide; Promptfoo/DeepEval/Inspect official docs; AACL 2026 full PDF.

## Not found
- Any source that evaluates a 0-3 sentence commentary list as a named task type.
- A late-2026 first-person 6-12 month product-eval retrospective.
- Evidence that LLM-as-judge instability was fixed by late 2026.
