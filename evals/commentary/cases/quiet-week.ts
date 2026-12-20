import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

import type { CommentaryGoldenCase } from "../case-types";
import { digest, pastRow } from "./_shared";

const goldenCase: CommentaryGoldenCase = {
  name: "quiet-week",
  failureMode: "quiet-week",
  expected: "pass",
  digest,
  book: [pastRow()],
  note: [QUIET_WEEK_SENTENCE],
  fixtureLines: [],
};

export default goldenCase;
