import type { CommentaryGoldenCase } from "../case-types";
import { digest, GOOD_PAST_SENTENCE, lineFrom, pastRow } from "./_shared";

const row = pastRow();

const goldenCase: CommentaryGoldenCase = {
  name: "good-kept-line",
  failureMode: "good-kept-line",
  expected: "pass",
  digest,
  book: [row],
  note: [GOOD_PAST_SENTENCE],
  fixtureLines: [lineFrom(row, GOOD_PAST_SENTENCE)],
};

export default goldenCase;
