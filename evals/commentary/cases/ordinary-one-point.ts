import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow({
  year: 2021,
  week: 14,
  points: 1,
  teamAbbreviation: "KC",
});
const sentence =
  "In 2021 week 14, players like Gordo, Alex, Ben, Kevin, Kyle, and Jordan scored 1 point with various teams, marking a notable week in that year.";

const goldenCase: CommentaryGoldenCase = {
  name: "ordinary-one-point",
  failureMode: "ordinary-one-point",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
