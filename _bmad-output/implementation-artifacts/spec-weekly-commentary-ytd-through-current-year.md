---
title: 'Weekly commentary year-to-date ends in the current year'
type: 'feature'
created: '2026-12-11'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A year-to-date line stops before the season the digest is in. The prompt removes that year's rows and tells the model not to write about it, and the checker drops any sentence that names it, so a span such as 2022 through 2024 never reaches the current year.

**Approach:** Year-to-date means a span of more than one year that ends in the current season, through the digest week. Show those current-season rows, and ask for a cross-year span that ends there when the rows include that year. Keep a sentence that names the current year when it also names an earlier year present in the rows. Still drop a sentence that is only the current year. A past-year-only line may still be kept. Do not show or cite a current-season week after the digest week.

</frozen-after-approval>

## Implementation Notes

- The prompt keeps every earlier year and adds current-season rows whose week is the digest week or earlier. A later week of that year stays out of the row JSON.
- The prompt asks for a cross-year span that ends in the current season through the digest week when those rows include that year, and it says a sentence that is only that year is not a line. Past-year-only lines stay allowed.
- Voice samples that list several years end at the digest year when that year is after 2024, and they do not name a week of the current season. A digest year of 2024 or earlier keeps the 2024 ending so the sample years stay in order.
- The checker counts the digest year as present only when a row for it is on or before the digest week. A sentence that names that year is kept when it also names an earlier year on that view, meaning a year before the digest year. A cited current-season cell is kept only on that same rule, and only through the digest week.
- The rejected "won in YEAR week N playing for TEAM with P points" shape is dropped even when the sentence also names another year. A scored line that names two years is still kept.
- Files: `src/lib/commentary/run-commentary.ts`, `src/lib/commentary/run-commentary.test.ts`, `src/lib/commentary/checker.ts`, `src/lib/commentary/checker.test.ts`.

## Review Triage Log

- low — reject. A 2024 row for someone else can confirm a sentence about Alice that also names 2026. The intent keeps one matching cell when an earlier year is present in the rows. Proving that year belongs to the same person is a new span check.
- low — patch. The first keep test used a 2026 clause that contradicted the 2026 row. That sentence now matches the cited 2024 cell and does not invent a different 2026 result. The checker still confirms one cell.
- low — patch. The later-week drop test had no in-range current-season row, so the year-on-view check dropped it without the week gate. The test now includes that row and still drops a week-6 citation. A later week named only in the prose is not a cited cell.
- medium — patch. Voice samples named week 8 and week 13 of the digest year, and a 2019 digest made the year list run backwards. Samples now say "the same week" and end at the digest year only when it is after 2024.
- medium — patch. "won in YEAR week N playing for TEAM with P points" was kept once a second year was added. That shape is dropped even with another year. A scored line that names two years is still kept.
- low — reject. The prompt does not say a past-year-only line is still allowed, and no runner test stores one beside current-season rows. The worthwhile-line list and the 2024 streak sample still allow it, and the checker tests already keep those lines.
- low — patch. Any other year counted as earlier, so a span could end after the digest year. The other year now has to be before the digest year.
- false. The spec does not require the same person, a cell for every named year, or a ban on a later week that appears only in the sentence. The intent is one cited cell plus an earlier year on the view. The tests follow that. The week gate, the samples, the rejected template, and the meaning of earlier were handled on their own lines.
