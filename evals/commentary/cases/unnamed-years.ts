import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow();
const sentence = "Better than last year.";

const goldenCase: CommentaryGoldenCase = {
  name: "unnamed-years",
  failureMode: "unnamed-years",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
