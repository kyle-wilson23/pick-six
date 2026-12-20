import type { CommentaryGoldenCase } from "../case-types";
import { digest, GOOD_PAST_SENTENCE, lineFrom, pastRow } from "./_shared";

const row = pastRow();
const note = [
  GOOD_PAST_SENTENCE,
  "Alice's 2024 loss is on the book.",
  "Alice took Buffalo for two in 2024.",
  "A fourth stored line over the cap.",
];

const goldenCase: CommentaryGoldenCase = {
  name: "line-cap",
  failureMode: "line-cap",
  expected: "fail",
  digest,
  book: [row],
  note,
  fixtureLines: note.map((sentence) => lineFrom(row, sentence)),
};

export default goldenCase;
