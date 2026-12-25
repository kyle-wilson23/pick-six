import { unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { GOOD_PAST_SENTENCE, digest, pastRow } from "./cases/_shared";
import { loadCommentaryGoldenCases } from "./load-cases";

const extraCasePath = join(
  dirname(fileURLToPath(import.meta.url)),
  "cases",
  "extra-good-note.ts",
);

afterEach(() => {
  try {
    unlinkSync(extraCasePath);
  } catch {
    // The pickup test removes the file itself when it finishes.
  }
});

describe("loadCommentaryGoldenCases", () => {
  it("loads every repo case file under evals/commentary/cases", async () => {
    const cases = await loadCommentaryGoldenCases();
    const names = cases.map((goldenCase) => goldenCase.name).sort();
    expect(names).toEqual(
      [
        "banned-phrase",
        "checker-leak",
        "dated-lone-score",
        "good-kept-line",
        "line-cap",
        "lone-current-season",
        "lone-past-score",
        "lone-past-score-two-point-win",
        "missing-year-to-date",
        "model-quiet-week",
        "ordinary-one-point",
        "ordinary-one-point-went",
        "padding",
        "playing-for",
        "quiet-week",
        "repeated-fact",
        "same-week-skipped",
        "unnamed-years",
        "year-to-date-not-first",
      ].sort(),
    );
  });

  it("picks up a new repo case file", async () => {
    try {
      writeFileSync(
        extraCasePath,
        `const goldenCase = ${JSON.stringify({
          name: "extra-good-note",
          failureMode: "quiet-week",
          expected: "pass",
          digest,
          book: [pastRow()],
          note: [GOOD_PAST_SENTENCE],
          fixtureLines: [],
        })};\nexport default goldenCase;\n`,
      );
      const cases = await loadCommentaryGoldenCases();
      expect(cases.some((goldenCase) => goldenCase.name === "extra-good-note")).toBe(
        true,
      );
    } finally {
      try {
        unlinkSync(extraCasePath);
      } catch {
        // afterEach also removes the file if this unlink misses it.
      }
    }
  });
});
