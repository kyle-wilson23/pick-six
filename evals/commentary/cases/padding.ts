import type { CommentaryGoldenCase } from "../case-types";
import { digest, GOOD_PAST_SENTENCE, lineFrom, pastRow } from "./_shared";

const row = pastRow();
const padded = "";

const goldenCase: CommentaryGoldenCase = {
  name: "padding",
  failureMode: "padding",
  expected: "fail",
  digest,
  book: [row],
  note: [GOOD_PAST_SENTENCE, padded],
  fixtureLines: [lineFrom(row, GOOD_PAST_SENTENCE), lineFrom(row, padded)],
};

export default goldenCase;
