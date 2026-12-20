import type { CommentaryGoldenCase } from "../case-types";
import { digest, lineFrom, pastRow } from "./_shared";

const row = pastRow({ week: 1 });
const sentence = "This is league history from 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "banned-phrase",
  failureMode: "banned-phrase",
  expected: "fail",
  digest,
  book: [row],
  note: [sentence],
  fixtureLines: [lineFrom(row, sentence)],
};

export default goldenCase;
