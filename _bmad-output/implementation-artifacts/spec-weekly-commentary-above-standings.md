---
title: 'Put weekly commentary above standings in the Tuesday digest'
type: 'feature'
created: '2026-12-20'
status: 'done'
review_loop_iteration: 0
baseline_revision: 'b0da29f81b085b3792084c500efc6a8d645542ae'
followup_review_recommended: false
context: []
warnings: []
deferred:
  - summary: >-
      Local Tuesday digest smoke checklist still lists standings, jailed team, CTA, and admin note without commentary position.
    evidence: |-
      docs/email-local-smoke-test-runbook.md AC4 preview row predates commentary and was already incomplete after story 10.2. This reorder did not create that omission.
    location: >-
      docs/email-local-smoke-test-runbook.md
    severity: low
---

<intent-contract>

## Intent

**Problem:** The Tuesday digest prints the weekly commentary after Standings and Jailed team. Members see scores first, so the note sits below the weekly result summary.

**Approach:** Keep the same "This week" section, heading, and line list. Move that section so it is the first body block after the league-week title and before Standings. Send and admin preview both render `TuesdayDigestEmail`, so one template move covers both surfaces.

## Boundaries & Constraints

**Always:**
- When `lines` is non-empty, render the existing "This week" heading and one paragraph per line. Empty `lines` still omits the section.
- Order in the rendered digest: optional test-league notice, league-week `h1`, "This week" when present, Standings, Jailed team, Make your picks, optional commissioner note.
- The league-week heading and the layout brand header stay above the commentary. "Top of the email" means the first content section under that title, immediately above Standings.
- Jailed team stays after Standings. CTA stays before the commissioner note.
- Debug on, a stopped run, commentary off, and a thrown runner still omit the section. Do not change when lines are passed.
- Admin preview uses the same template order and still does not call the model.

**Never:**
- Do not change commentary generation, the checker, debug hold, on/off, spend, or stored sentences.
- Do not put commentary on a member page or change the league admin email screen's held-note layout.
- Do not rename "This week", restyle the section, or move Standings, Jailed team, the CTA, or the commissioner note except as required to insert commentary above Standings.
- Do not rewrite planning docs for this pass.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Proved lines | `lines` has one or more sentences | "This week" and those sentences appear after the league-week heading and before "Standings" | N/A |
| Quiet week | `lines` is the quiet sentence | Same position as proved lines | N/A |
| Empty lines | `lines` omitted or `[]` | No "This week" section; Standings still follows the heading | N/A |
| Test league with lines | `isTestLeague` true and non-empty `lines` | Test notice, then heading, then "This week", then Standings | N/A |
| Debug on / stopped / off | Send or preview passes no lines | Scores email with no commentary section | Scores still send |

</intent-contract>

## Code Map

- `src/lib/email/templates/TuesdayDigestEmail.tsx` — member surface. Heading ~101–103, Standings ~105–140, Jailed team ~142–147, "This week" ~149–160, CTA ~162, commissioner note ~164–170. Move the `lines.length > 0` block to immediately after the `h1` and before the Standings `Section`. Leave heading text, styles, and the empty-omit rule unchanged.
- `src/lib/email/templates/EmailLayout.tsx` ~40 — brand header wraps every template. Leave it. Commentary stays inside `TuesdayDigestEmail` children, below that header.
- `src/lib/email/send-tuesday-digest.ts` ~128–150 — still computes `lines` and passes them into the template. No send-path change.
- `src/app/api/leagues/[leagueId]/email/tuesday-preview/route.ts` ~70–89 — still passes stored sentences into the same template. No preview-path change unless a test needs an order assertion.
- `src/lib/email/templates/email-templates.test.tsx` ~49–68 — currently asserts jailed before the line and the line before the CTA. Change that case to heading / "This week" / Standings / Jailed team / CTA / commissioner note. The no-lines case at ~46 still expects no "This week".
- `src/lib/email/send-tuesday-digest.test.ts` ~289–290 — currently asserts Jailed team before "This week" before the CTA. Assert "This week" before Standings, then Jailed team, then the CTA. Other cases that only check presence or absence stay.
- `src/app/api/leagues/[leagueId]/email/tuesday-preview/route.test.ts` ~92–93 — currently asserts the stored line before the CTA. Add that the line appears before "Standings". Debug-on omit stays.

## Tasks & Acceptance

**Execution:**
- `src/lib/email/templates/TuesdayDigestEmail.tsx` -- move the "This week" section to immediately after the league-week heading and before Standings -- the member email surface
- `src/lib/email/templates/email-templates.test.tsx` -- assert commentary above Standings, then Jailed team, CTA, and commissioner note; keep the empty-lines omit -- template order
- `src/lib/email/send-tuesday-digest.test.ts` -- update the delivering on-send order assertions to "This week" before Standings -- send surface
- `src/app/api/leagues/[leagueId]/email/tuesday-preview/route.test.ts` -- assert a stored proved line appears before Standings -- preview surface

**Acceptance Criteria:**
- Given a Tuesday digest render with non-empty commentary lines, when the HTML is produced, then "This week" and those lines appear after the league-week heading and before Standings, and Jailed team, the picks CTA, and any commissioner note keep their current relative order after Standings.
- Given commentary is omitted because lines are empty, debug is on, the run stopped, or commentary is off, when the digest is rendered, then the email has no "This week" section and Standings still follows the heading.
- Given an admin opens Tuesday preview with a completed stored note and debug off, when the preview HTML is returned, then that note appears above Standings and the preview does not call the model.

## Spec Change Log

## Review Triage Log

### 2026-12-20 — Review pass
- verdicts: 31 findings — high 0, medium 0, low 21, false 10, maybe-false 0
- findings:
  - `[low]` `[patch]` Send order checks can pass if "This week" is missing — `indexOf("This week")` is `-1` when absent; patched by requiring the heading in the delivering on-send case.
  - `[low]` `[reject]` Send proved-lines case did not assert sentences before Standings — template test already pins sentence order; after the patch the send case also asserts each sentence before Standings. Extra remaining send-title coverage is unlikely to be met as a user-facing miss.
  - `[low]` `[reject]` Preview tests omit full digest order — preview renders the same template the template tests already order-check.
  - `[low]` `[reject]` Brand header order is untested — `EmailLayout` still wraps children with the brand header; adding a header assertion is extra coverage, not a layout defect.
  - `[low]` `[reject]` Spec Code Map still describes the pre-move template — fixing this edits the spec.
  - `[low]` `[reject]` Story 10.2 still says the note sits after jailed — that file is a completed historical story spec; current template order is the live contract.
  - `[low]` `[reject]` Spec tasks omit quiet-week and test-league matrix rows — fixing this edits the spec; tests now cover those rows.
  - `[low]` `[reject]` Matrix omit row does not name a thrown runner — fixing this edits the spec; the thrown-runner send test still omits the section.
  - `[false]` `[reject]` Empty-lines matrix names `[]` but the template test omits the prop — `lines = []` makes an omitted prop the same empty list.
  - `[low]` `[reject]` Test-league case does not assert the sentence between heading and Standings — it asserts "This week" in that slot, and the proved-lines case asserts the sentence.
  - `[low]` `[reject]` Quiet-week template case stops before Jailed team and the CTA — the proved-lines template case already checks that remaining order.
  - `[low]` `[reject]` Omit-path send cases do not assert Standings follows the heading — the empty-lines template case asserts `<h1` before Standings.
  - `[low]` `[reject]` Spec `context` is empty — fixing this edits the spec.
  - `[low]` `[defer]` Smoke checklist omits commentary position — pre-existing runbook gap from before this reorder.
  - `[false]` `[reject]` Verification omits the commentary golden-set eval — this change moves digest layout and does not change commentary generation, checking, or stored sentences.
  - `[low]` `[reject]` Multiple commentary paragraphs order is untested — the template maps `lines` in order, and the send case now asserts each proved sentence before Standings.
  - `[low]` `[reject]` Preview quiet-week case does not assert the league-week heading — the quiet-week template case asserts `<h1` before "This week".
  - `[low]` `[reject]` AC1 does not mention the test-league notice or brand header — fixing this edits the spec.
  - `[low]` `[patch]` Edge: missing "This week" lets the proved-lines send order assert pass — same defect as the first send-order finding; patched with `toContain("This week")`.
  - `[low]` `[patch]` Edge: missing "This week" lets the quiet-week send order assert pass — patched with `toContain("This week")`.
  - `[low]` `[patch]` Edge: missing test-league notice lets the notice-order assert pass — patched with `toContain(TEST_LEAGUE_EMAIL_BODY_NOTICE)`.
  - `[false]` `[reject]` Intent: commentary is not literally the first bytes of the message — "above the standings" plus the existing title and header select the first content section under the league-week title.
  - `[false]` `[reject]` Intent: tests read HTML source order rather than a mailbox — rendered Tuesday digest HTML is the project's email surface.
  - `[false]` `[reject]` Intent: preview HTML starts with a Subject banner — that banner is preview chrome; the digest body still places commentary above Standings.
  - `[low]` `[reject]` Intent: send test does not assert the league-week heading before "This week" — template tests assert `<h1` before "This week".
  - `[low]` `[reject]` Intent: brand header order is untested — same as the earlier brand-header finding.
  - `[false]` `[reject]` Intent: member pages and the admin held-note screen are unchanged — the intent names the email.
  - `[false]` `[reject]` Intent: inbox subject and preview snippet are unchanged — the intent is body placement above Standings.
  - `[false]` `[reject]` Intent: the "This week" section chrome was kept — weekly commentary is that existing section.
  - `[false]` `[reject]` Intent: Jailed team still follows Standings — the intent names Standings as the landmark.
  - `[false]` `[reject]` Intent: omit behavior is unchanged — placing commentary does not require showing it when lines are absent.

## Verification

**Commands:**
- `npm test` -- expected: unit suite passes, including the digest order assertions

## Auto Run Result

Summary: The Tuesday digest now prints weekly commentary in the existing "This week" section after the league-week heading and before Standings. Send and admin preview both use that template. Empty lines, debug hold, stopped runs, commentary off, and a thrown runner still omit the section.

Files changed:
- `src/lib/email/templates/TuesdayDigestEmail.tsx` — moved the "This week" block above Standings
- `src/lib/email/templates/email-templates.test.tsx` — order coverage for proved lines, quiet week, empty lines, and the test-league notice
- `src/lib/email/send-tuesday-digest.test.ts` — send-path order for proved lines and the quiet week
- `src/app/api/leagues/[leagueId]/email/tuesday-preview/route.test.ts` — preview stored lines appear before Standings
- `_bmad-output/implementation-artifacts/spec-weekly-commentary-above-standings.md` — this run's spec

Review findings breakdown:
- Patches applied: 4 low test-guard findings. Send tests now require "This week" and assert each commentary sentence before Standings. The test-league template case now requires the notice before checking order.
- Deferred: 1 low pre-existing smoke-runbook omission of commentary position.
- Rejected: remaining findings were missing extra assertions already covered on the template surface, requests to edit this spec or a historical story spec, or intent readings the implemented placement does not follow. Reasons are in the triage log.

Follow-up review recommendation: false. This pass patched 4 low entries and no high or medium entries.

Verification: `npm test` passed, 177 files and 1302 tests. Matrix rows for proved lines, quiet week, empty lines, test league with lines, and omit paths are covered by the digest, send, and preview tests.

Residual risks: order is asserted on rendered HTML `indexOf`, not in a mail client. Historical story 10.2 text still describes the old after-jailed placement.
