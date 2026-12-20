import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow({ year: 2024, week: 1 });
const sentence = "Alice's 2019 win showed up again in 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "checker-leak",
  failureMode: "checker-leak",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
