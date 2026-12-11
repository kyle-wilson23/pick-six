---
title: 'Discourage ordinary one-point crowd notes'
type: 'feature'
created: '2026-12-11'
status: 'done'
route: 'oneshot'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The note treated a crowd of ordinary correct picks as news. In 2021 week 14, several players scored 1 point on various teams, and the line called that a notable week. In most weeks, most participants score 1 point by picking correctly. That line is not useful.

**Approach:** Tell the model that 1 point is the ordinary correct pick, and that a line whose news is several people scoring 1 point in a week is not a fact, whether the teams match or vary. Do not call that week notable. Keep a line whose news is something else, including several people scoring 2 on the same team, a streak, a season high or low, the same person and week across years, or a week of misses. If the model still writes the ordinary 1-point crowd, do not store it. Leave the priority order, the row filter, the cap, and the ceiling as they are.

</frozen-after-approval>

## Implementation Notes

- The prompt says 1 point is the ordinary correct pick, and that a line whose news is several people scoring 1 point in a week is not a fact, whether the teams match or vary. It tells the model not to call that week notable, and it rejects the 2021 week 14 crowd sentence.
- The checker drops a one-week crowd of ordinary correct picks. That is a sentence that says "1 point," "1 points," "1-point," or "one point," and names a crowd: players, people, player, various teams, or at least two comma-separated names. It does not drop a streak, a span of weeks, a high or low, a sentence that also says 2 points, a sentence that names two years, or the existing wider claims (in a row, straight, highest, lowest, only). A week of misses stays because it does not say 1 point.
- The prompt says that crowd does not fill the second line, and that a streak, a season high or low, a 2-point crowd, the same person and week across years, and a week of misses still count.
- Priority order, the row filter, the cap, the ceiling, and the voice samples are unchanged.
- Files: `src/lib/commentary/run-commentary.ts`, `src/lib/commentary/run-commentary.test.ts`, `src/lib/commentary/checker.ts`, `src/lib/commentary/checker.test.ts`.

## Review Triage Log

- `medium` — patch. The first matcher stored paraphrases that did not use the exact words "1 point" plus "players." It now also matches "1 points," "1-point," "one point," "player," and a list of two or more comma-separated names.
- `medium` — patch. That same matcher dropped a streak, a high or low, a cross-year line, and a 2-point line that also mentioned 1 point. Those are exempt, along with a span of weeks.
- `medium` — patch. The prompt banned the crowd without saying it does not fill the second line, and without restating the lines that still count. It now says both.
- `low` — patch. The tests only used the rejected sample, so a same-team crowd, a name list, "various teams" alone, and the keep cases were unlocked. Those cases are now asserted, and the prompt test requires the `Rejected:` prefix.
- `false` — A shared constant between the checker test and the prompt would import the server-only runner into the checker test. The checker test keeps its own sentence.
