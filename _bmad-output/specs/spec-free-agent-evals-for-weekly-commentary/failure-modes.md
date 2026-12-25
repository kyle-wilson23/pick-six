# Starting failure modes

The first golden set is the commentary-contract drops plus production failures this repo already shipped and then fixed. Each is a named failure a golden case can assert.

| Name | Bad note | Why it is in the first set |
| --- | --- | --- |
| line-cap | More than 3 stored lines | Commentary contract: 0 to 3 lines, not padded |
| padding | A stored line added only to fill the list | Commentary contract: does not pad |
| banned-phrase | A line that says "league history" or "all-time" | Checker drops these phrases |
| unnamed-years | A year comparison that does not name the years | Checker drops unnamed year comparisons |
| model-quiet-week | The model wrote `Quiet week. Nothing new for the record book.` | Quiet-week line is app-written |
| lone-current-season | A lone current-season single-result line | Commentary contract drops it |
| checker-leak | A stored line whose cited cells or counts fail the checker | Checker is the store gate; a leak is a regression |
| repeated-fact | Two stored lines restating the same fact | Production note stored the same fact three times |
| dated-lone-score | `In YEAR week N, Name scored P points on TEAM` as the whole claim | Production note stored that form for Jack, Gordo, and Scott |
| lone-past-score | One person, one week, one past year, and that score is the whole claim, including a 2-point-win paraphrase | Production note stored `Colin Heritage-Green scored 2 points on CLE in week 8 of 2024.` Week 16 stored `Colin scored a 2-point win on CLE in week 8 of 2024.` |
| missing-year-to-date | Digest-year rows through the digest week, and the stored note has no year-to-date line | Prompt ranking failed: a different-week past line stored when a year-to-date line was available |
| year-to-date-not-first | A year-to-date line is stored after a lower-priority line | The stored note did not keep year-to-date first |
| same-week-skipped | After year-to-date, a different-week line is stored while an earlier year has the digest week and no same-week earlier-year fact is kept first | The stored note skipped the digest week in an earlier year |
| ordinary-one-point | A stored line whose news is an ordinary 1-point week | Checker drops ordinary 1-point weeks, including a crowd |
| playing-for | A stored line that still says playing for, played for, or plays for | Checker rewrites those phrases to `with`; a leak is a regression |

A stored note that is exactly the quiet-week sentence after a normal finish with nothing confirmed is a pass, not a failure.

Out of the first deterministic set:

- Formal last names. A checker-valid formal sentence is stored unchanged.
- Vague wording with no number. That is a quality judgment, not a string check.

Wording and "is this a good note?" wait for a named subjective failure and a calibrated judge (CAP-5). Product Talk and LangChain require that calibration and name no numeric agreement bar. This league has no labeled notes and no measured rate, so no numeric bar is set. A judge still cannot fail a release until a measured agreement exists.
