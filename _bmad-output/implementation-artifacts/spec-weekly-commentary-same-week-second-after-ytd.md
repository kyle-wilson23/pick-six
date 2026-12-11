---
title: 'Same-week past facts rank second after year-to-date'
type: 'feature'
created: '2026-12-11'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The prompt already prefers the digest week in earlier years, so a fact about that week in a past season is allowed. That preference is not ranked under year-to-date. The year-to-date ask sits beside it, so the model can lead with either.

**Approach:** Tell the model the order. First, when the rows include the digest year, a year-to-date line: a span of more than one year that ends in that year, through the digest week. Second, a record or other interesting fact about that same week number in an earlier year, including one past season. A past-season streak, a season high or low, or a fact about a different week may still be written, after those two. A sentence that is only the digest year is still not a line. One cited cell, the line cap, the ceiling, the checker, and which rows are shown stay as they are. The checker does not drop or reorder a line because of its topic.

</frozen-after-approval>

## Implementation Notes

- The prompt tells the model to write a year-to-date line first when the rows include the digest year. That line is a span of more than one year that ends in the digest year through the digest week and names an earlier year in the rows.
- Second, when an earlier year in the rows has the digest week, a record or other interesting fact about that week in one or more earlier years. One past season is enough. Those two are written in that order only when the rows support them.
- After them, a past-season streak, a season high or low that is not the year-to-date line, or a fact about a different week may still be written. The worthwhile list includes the year-to-date span. Sample order is called out as not the line order. The samples themselves are unchanged.
- A sentence that is only the digest year is still rejected. The checker, the row filter, the line cap, and the ceiling are unchanged. The checker still does not rank topics.
- Files: `src/lib/commentary/run-commentary.ts`, `src/lib/commentary/run-commentary.test.ts`.

## Review Triage Log

- `medium` — patch. The lead sentence listed a year-to-date line and a multi-year span with a comma, and "through week N" sat outside the span. The prompt now says the year-to-date line is that span, ending in the digest year through the digest week, and that it names an earlier year in the rows.
- `medium` — patch. "Second" read as required even when that week was missing, and "after those" held back a supported later fact. The prompt now writes each ranked line only when the rows support it, and says to write them in that order.
- `medium` — patch. "Including one past season" could be read as a cap of one season. The prompt now says one or more earlier years, and that one past season is enough.
- `medium` — patch. The worthwhile list omitted the year-to-date span, and a season high or low was only in the later group, so the lead line was also described as later. The list now includes that span, and a later season high or low is one that is not the year-to-date line.
- `false` — "The three kept sentences use different shapes" forbids three sentences of one shape. It does not drop the second line when two shapes match.
- `low` — patch. The voice samples still open with a streak. One sentence now says sample order is not the line order. The samples themselves stay.
- `low` — patch. Separate `toContain` checks would pass if the ranking sentences were reordered. The 2026 and 2019 tests now require those three sentences as one contiguous block.
