import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow({
  personId: "person-jack",
  userDisplayName: "Jack",
  year: 2022,
  week: 10,
  teamAbbreviation: "WAS",
});
const sentence = "In 2022 week 10, Jack scored 2 points on WAS.";

const goldenCase: CommentaryGoldenCase = {
  name: "dated-lone-score",
  failureMode: "dated-lone-score",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
