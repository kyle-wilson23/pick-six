import type { CommentaryGoldenCase } from "../case-types";
import { alice, digest, GOOD_PAST_SENTENCE, lineFrom, pastRow } from "./_shared";

const past = pastRow();
const ytd = "Through week 4, 2026 sits beside 2024.";

const goldenCase: CommentaryGoldenCase = {
  name: "year-to-date-not-first",
  failureMode: "year-to-date-not-first",
  expected: "fail",
  digest,
  book: [alice, past],
  note: [GOOD_PAST_SENTENCE, ytd],
  fixtureLines: [lineFrom(past, GOOD_PAST_SENTENCE), lineFrom(alice, ytd)],
};

export default goldenCase;
