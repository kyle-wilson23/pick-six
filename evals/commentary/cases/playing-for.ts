import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const y2022 = pastRow({ year: 2022, teamAbbreviation: "LAC" });
const y2024 = pastRow({ year: 2024, teamAbbreviation: "LAC" });
const sentence = "Kyle scored 2 points playing for LAC in 2022 and 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "playing-for",
  failureMode: "playing-for",
  expected: "fail",
  digest,
  book: [y2022, y2024],
  note: [sentence],
  fixtureLines: [lineFrom(y2022, sentence)],
};

export default goldenCase;
