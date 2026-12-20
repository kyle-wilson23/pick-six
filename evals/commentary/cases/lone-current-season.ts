import type { CommentaryGoldenCase } from "../case-types";
import { alice, digest, lineFrom } from "./_shared";

const sentence = "Troy Wefers scored 2 points on ARI in week 6 of 2026.";
const troy = {
  ...alice,
  personId: "person-troy",
  userDisplayName: "Troy Wefers",
  year: 2026,
  week: 6,
  teamAbbreviation: "ARI",
};

const goldenCase: CommentaryGoldenCase = {
  name: "lone-current-season",
  failureMode: "lone-current-season",
  expected: "fail",
  digest: { year: 2026, week: 6 },
  book: [troy],
  note: [sentence],
  fixtureLines: [lineFrom(troy, sentence)],
};

export default goldenCase;
