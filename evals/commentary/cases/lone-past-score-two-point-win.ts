import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow({
  personId: "person-colin",
  userDisplayName: "Colin Heritage-Green",
  year: 2024,
  week: 8,
  teamAbbreviation: "CLE",
});
const sentence = "Colin scored a 2-point win on CLE in week 8 of 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "lone-past-score-two-point-win",
  failureMode: "lone-past-score",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
