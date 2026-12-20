# Digest: follow-up after Vitest 5 willingness

Assistant: deepen. Accessed 2026-12-20. Decision constraint changed: user is willing to migrate this repo to Node 22 and Vitest 5.

## Key claims
- claim: vitest-evals 0.19.0 still peers `vitest >=5 <6`, `ai >=4 <7`, and `zod >=3 <5`.
  source: https://www.npmjs.com/package/vitest-evals
  publisher: Sentry / npm
  pub_date: 2026-12-01
  accessed: 2026-12-20
  confidence: high
  class: compatibility

- claim: Vitest 5.0 requires Vite >= 6.4.0 and Node.js >= 22.12.0. `vite` is now a required peer dependency. `clearMocks` defaults to true. Nested `vi.mock` / `vi.hoisted` throw. Unawaited `.resolves` / `.rejects` fail the test.
  source: https://vitest.dev/guide/migration.md
  publisher: Vitest
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: compatibility

- claim: vitest-evals docs recommend a separate eval command and `vitest.evals.config.ts`. Evals call `run(input)`, then Vitest assertions and optional judges.
  source: https://vitest-evals.sentry.dev/docs
  publisher: Sentry
  pub_date: undated
  accessed: 2026-12-20
  confidence: high
  class: compatibility

- claim: The vitest-evals matcher accepts raw values and synthetic judge context. Pass every context field the judge needs when the value did not come from fixture `run(...)`.
  source: https://www.npmjs.com/package/vitest-evals
  publisher: Sentry / npm
  pub_date: 2026-12-01
  accessed: 2026-12-20
  confidence: high
  class: compatibility

- claim: Promptfoo supports Node.js 22.x from 22.22.2, 24.x from 24.15.0, and 26 or later.
  source: https://www.promptfoo.dev/docs/installation/
  publisher: Promptfoo
  pub_date: 2026-12-20
  accessed: 2026-12-20
  confidence: high
  class: compatibility

## Project constraints observed this follow-up (not vendor claims)
- Repo depends on `vitest ^3.2.4`, `ai ^6.0.332`, `zod ^4.3.6`, `@types/node ^20`. No direct `vite` dependency.
- Local Node is v20.19.0.
- 172 `*.test.{ts,tsx}` files.

## Scoring note
Original matrix kept vitest-evals Vitest/CI at 2 and health at 2 because of the Vitest 3 pin and undocumented stored-note workflow. After a Vitest 5 migration, Vitest/CI can be 5. Health can be 3 if the stored Tuesday note is scored with raw-value judges or ordinary assertions, matching DIY Vitest. That re-score is 4.45 versus Promptfoo 4.25.
