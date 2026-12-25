import type { CommentaryGoldenCase } from "../case-types";
import { alice, digest, lineFrom, pastRow } from "./_shared";

const past = pastRow();
const week8 = pastRow({
  week: 8,
  outcome: "LOSS",
  points: 0,
  teamAbbreviation: null,
});
const ytd = "Through week 4, 2026 sits beside 2024.";
const differentWeek = "Alice's 2024 week 8 loss is on the book.";

const goldenCase: CommentaryGoldenCase = {
  name: "same-week-skipped",
  failureMode: "same-week-skipped",
  expected: "fail",
  digest,
  book: [alice, past, week8],
  note: [ytd, differentWeek],
  fixtureLines: [
    lineFrom(alice, ytd),
    lineFrom(week8, differentWeek),
    lineFrom(past, "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF."),
  ],
};

export default goldenCase;
