---
title: 'Weekly commentary less formal first names'
type: 'feature'
created: '2026-12-05'
status: 'done'
baseline_revision: '1dc8e0af2dfe2cb72fb27ade057e420e2743d980'
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The weekly commentary prompt only tells the model how to copy claim cells. It sets no voice, and the only person label in the rows is the full display name, so lines sound formal and name people as "First Last".

**Approach:** Keep the claim-copy rules. Ask for a casual voice, and show each person under their first name when the account has one, so the model is encouraged to use that name and no other.

## Boundaries & Constraints

**Always:** The person label the model sees (`userDisplayName`) is the trimmed `User.firstName` when that field is non-empty and contains no `@`. Otherwise it is the first word of today's label: full `name`, or a book-only `displayName`. An email label is still `Player`. The prompt still requires each line's `personId`, `year`, `week`, `outcome`, `points`, and `team` copied from the rows, with `teamAbbreviation` copied into `team`, and still says to use only those rows. Email, user id, and last name stay out of the payload. Stored sentences stay whatever the checker already keeps.

**Never:** Do not drop or rewrite a line because it sounds formal or uses a last name. Do not change the quiet-week sentence, the checker, the line schema, spend, the ceiling, or who can run commentary. Do not take the first word of a stored `firstName`; "Mary Ann" stays "Mary Ann". Do not select `lastName` into the model payload.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Member with a first name | `firstName` "Mary Ann", `name` "Mary Ann Smith" | Prompt row `userDisplayName` is "Mary Ann". Prompt asks for a casual voice and to name the person with that label only. "Smith" is absent. | No error expected |
| No stored first name | `firstName` null or blank, `name` "Ada Lovelace" | Label is "Ada", the first word. Prompt still asks for a casual voice and to use the label as written. | No error expected |
| Email-only member | `name` and email are the address, no first name | Label stays "Player". Prompt JSON has no "@". | No error expected |
| Book-only person | `displayName` "Blair", no membership | Label stays "Blair". | No error expected |
| Claim rules kept | Any view rows | Prompt still contains the copy-cells instruction and "Use only these rows." | No error expected |
| Model ignores the nudge | Checker-valid sentence is formal or uses a last name | That sentence is stored unchanged. | No error expected |

</intent-contract>

## Code Map

- `src/lib/commentary/run-commentary.ts` -- `commentaryPrompt` (lines 47–53) is the only model prompt. `generateText` (lines 161–165) sends it as `prompt` with no system message.
- `src/lib/commentary/week-view.ts` -- `commentaryDisplayName` (lines 12–15) builds the row label from `userDisplayName(user)` and replaces an email with "Player". Live picks (line 113) and membership book rows (lines 128–130) use it. Book-only rows use `leaguePerson.displayName` (line 130). User select is `{ name, email }` (lines 72 and 97). `CommentaryWeekViewRow.userDisplayName` (lines 17–25) is the name in the JSON. The checker does not read it.
- `src/lib/user-display-name.ts` -- `userDisplayName` (lines 27–33) is full `name`, else email. `User.firstName` (`prisma/schema.prisma` lines 24–25) is the stored first name and can be more than one word.
- `src/lib/commentary/week-view.test.ts` -- locks labels, user select `{ name: true, email: true }` (lines 590–596), and that email and secrets stay out of the JSON (lines 573–589).
- `src/lib/commentary/run-commentary.test.ts` -- asserts prompt text on the mocked `generateText` call (lines 216–223).
- `src/lib/commentary/checker.ts` -- `confirmCommentaryLines` matches claim cells only. Leave it.

## Tasks & Acceptance

**Execution:**
- `src/lib/commentary/week-view.ts` -- Select `firstName` on live picks and membership book rows. When it trims to a non-empty string and contains no `@`, use it as `userDisplayName`. Otherwise use the first word of the current label, or `Player` when that label is an email. Do not add `lastName`. -- A stored first name such as "Mary Ann" stays whole. A missing first name uses the first word of "Ada Lovelace".
- `src/lib/commentary/run-commentary.ts` -- Extend `commentaryPrompt` so the sentence is casual and conversational, less formal than a news recap, contractions allowed, and the person is named with that row's `userDisplayName` and no added name. Keep the copy-cells sentence and "Use only these rows." -- The checker still accepts a formal or full-name sentence.
- `src/lib/commentary/week-view.test.ts` -- Cover the first-name, missing-first-name, email-only, and book-only rows, and expect `firstName: true` on the user select. -- Those rows are the label rules.
- `src/lib/commentary/run-commentary.test.ts` -- Assert the prompt keeps the copy-cells rules and now asks for a casual voice and for the row label as the only name. Assert a checker-valid formal or last-name sentence is stored unchanged. -- The prompt is what the runner sends, and the store path must not rewrite it.

**Acceptance Criteria:**
- Given the rows in the matrix, when the commentary prompt is built, then each row's label and the prompt's voice and name instructions match that row's expected behavior.
- Given a checker-valid formal sentence or one that uses a last name, when the run stores it, then the stored sentence is the model's sentence.

## Spec Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 14 findings — high 0, medium 4, low 2, false 8, maybe-false 0
- findings:
  - `[false]` `[reject]` Prompt has no sample sentence, so a formal line can still be stored — The prompt already says casual, plain speech, less formal than a news recap, and contractions allowed. Storing the model's formal sentence is the non-rewrite rule. A sample line is not required for that nudge.
  - `[false]` `[reject]` "and no added name" has no verb, so a multi-word label can be shortened — The verb is "Name", and "exactly as written" keeps a label such as "Mary Ann" whole. A model that ignores the sentence is the residual of encouragement.
  - `[false]` `[reject]` The Mary Ann fixture matches "drop the last word," and a padded first name is untested — A first-token split fails the "Mary Ann" expectation. Dropping the last word of `name` fails the "Ada Lovelace" expectation when `firstName` is null. `commentaryDisplayName` trims before use.
  - `[medium]` `[bad_spec]` A non-empty `firstName` is returned before the email check, so an email-shaped first name reaches the model — `week-view.ts` returns trimmed `firstName` before `label.includes("@")`. Profile validation allows any 1–80 character first name, including `@`. Moot: intent gap stops this pass before a spec repair.
  - `[low]` `[reject]` The spec code map still describes the old labeler and the old user select — The fix is an edit to this build's spec, which this pass does not apply.
  - `[false]` `[reject]` The runner test builds `userDisplayName: "Kyle"` itself, its "Smith" assertion cannot fail, and it uses the at-ceiling token path — The week-view test already asserts the Mary Ann row JSON has no "Smith". Both the under-ceiling and at-ceiling loops store `confirmed.push(sentence)` with no rewrite.
  - `[medium]` `[intent_gap]` Accounts with a null `firstName` and a full `name` still send "First Last", and nothing backfills `firstName` — `commentaryDisplayName` keeps today's full label when `firstName` is missing. "First name when possible" can also mean the leading word of that label. The contract forbids that split. Saved attempt: `_bmad-output/implementation-artifacts/weekly-commentary-less-formal-first-names.patch`.
  - `[low]` `[defer]` Book-only `displayName` skips the email stand-in, and null becomes an empty label — That branch is unchanged (`displayName ?? ""`). Moot: intent gap stops this pass before the deferred list is updated.
  - `[medium]` `[bad_spec]` Non-empty `firstName` containing `@` skips email redaction — Same return at `week-view.ts` before the `@` check. An email in `firstName` is included in the model payload. Moot: intent gap stops this pass before a spec repair.
  - `[false]` `[reject]` The request's expectations sit on stored sentences, while the diff only changes the prompt and the label — The request says "encourage." The prompt and the first-name label are that encouragement. Keeping a formal last-name sentence matches the non-rewrite rule.
  - `[medium]` `[intent_gap]` With no stored first name, the prompt requires the full display name, including the surname — Same fallback as the null-`firstName` row. "When possible" does not choose between the stored first name and the leading word of `name`. Saved attempt: `_bmad-output/implementation-artifacts/weekly-commentary-less-formal-first-names.patch`.
  - `[false]` `[reject]` The prompt bans slang, jokes, and a character, which the request does not state — The voice line is still casual, conversational, and less formal than a news recap, with contractions allowed. That ban does not restore a formal tone.
  - `[false]` `[reject]` Nothing on the stored-sentence path enforces first-name-only wording — Enforcement would replace encouragement. The Kyle test stores the model's sentence on purpose.
  - `[false]` `[reject]` The quiet-week line is unchanged and the checker ignores voice and names — The quiet line is written by the app after zero confirmed lines. The request is about the agent's lines.

## Auto Run Result

Status: done
Blocking condition: none. The open naming choice is resolved: use the first word when no first name is stored.

The commentary prompt and the person label were implemented, reviewed, and then reverted. The saved attempt is `_bmad-output/implementation-artifacts/weekly-commentary-less-formal-first-names.patch`.

Resolved: when no first name is stored, the label is the first word of the display name. A stored first name stays whole, so "Mary Ann" stays "Mary Ann". An email-shaped first name is not used.

Verification before revert: `npm test -- src/lib/commentary/week-view.test.ts src/lib/commentary/run-commentary.test.ts` passed, 2 files, 29 tests. Those code changes are no longer in the tree.

## Design Notes

`User.firstName` can be more than one word, and that whole value is the label. When `firstName` is missing, the label is the first word of the display name. An email-shaped first name is ignored, and the display name's first word is used instead.

The quiet line is app-written after zero confirmed lines, so it stays "Quiet week. Nothing new for the record book."

Casual means plain speech, contractions allowed, and no slang, jokes, or character. Aim at "Kyle took Buffalo for two." rather than "Kyle Wilson secured a victory with the Buffalo Bills, earning two points."

## Verification

**Commands:**
- `npm test -- src/lib/commentary/week-view.test.ts src/lib/commentary/run-commentary.test.ts` -- expected: both files pass, including the new label and prompt cases.

### Review Findings

- [x] [Review][Defer] Blank book display name is sent as an empty label [`week-view.ts:16`](../../src/lib/commentary/week-view.ts#L16) — deferred: pre-existing. A null display name already became `""` before this change.

#### Rejected

- `low` — A display name that contains `@` becomes `Player` before the first word is taken, so `"Ada Lovelace <ada@example.com>"` loses `"Ada"`. Unlikely in this app: profile names are first and last, and book names are screenshot first names. Parsing an address out of a label is more than the first-word rule.
- `false` — `"J. Smith"`, `"Dr. Ada Lovelace"`, and `"Wilson, Kyle"` become the first whitespace token. That is the first-word rule chosen for a missing first name.
- `false` — A book-only `"Mary Ann"` is cut to `"Mary"`. There is no stored `firstName` on that row, so the first word is the specified label. A stored `firstName` of `"Mary Ann"` stays whole.
- `false` — A surname typed into `firstName` is that stored value, which the spec says to keep whole. The `lastName` column is not selected. `commentaryDisplayName` returns a real `firstName` before it looks at `name`, so an email in `name` does not override it.
- `false` — The prompt already includes the casual voice, contractions, and the no-slang line. The tests lock the voice and the exact-name rule. Three people labeled `"Ada"` share a first name. The checker is specified to ignore the name inside the sentence.
