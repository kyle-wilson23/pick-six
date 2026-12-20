import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

import type { CommentaryGoldenCase } from "../case-types";
import { digest, GOOD_PAST_SENTENCE, lineFrom, pastRow } from "./_shared";

const row = pastRow();

const goldenCase: CommentaryGoldenCase = {
  name: "model-quiet-week",
  failureMode: "model-quiet-week",
  expected: "fail",
  digest,
  book: [row],
  note: [QUIET_WEEK_SENTENCE, GOOD_PAST_SENTENCE],
  fixtureLines: [lineFrom(row, QUIET_WEEK_SENTENCE)],
};

export default goldenCase;
