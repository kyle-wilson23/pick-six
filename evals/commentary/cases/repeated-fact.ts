import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const jack = pastRow({
  personId: "person-jack",
  userDisplayName: "Jack",
  week: 3,
  teamAbbreviation: "WAS",
});
const jackEarlier = { ...jack, year: 2022, week: 10 };
const first =
  "Jack scored a 2-point win on WAS in 2024 week 3, and he also got 2 points on WAS in 2022 week 10.";
const restated =
  "In 2022 week 10, Jack got 2 points on WAS, the same as in week 3 of 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "repeated-fact",
  failureMode: "repeated-fact",
  expected: "fail",
  digest,
  book: [jack, jackEarlier],
  note: [first, restated],
  fixtureLines: [lineFrom(jack, first), lineFrom(jackEarlier, restated)],
};

export default goldenCase;
