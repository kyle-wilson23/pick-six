import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const dir = dirname(fileURLToPath(import.meta.url));

describe("commentary eval judge gate", () => {
  it("does not run an LLM judge in this slice", () => {
    const sources = ["golden.eval.ts", "harness.ts", "assertions.ts"].map((file) =>
      readFileSync(join(dir, file), "utf8"),
    );
    for (const source of sources) {
      expect(source).not.toMatch(/createJudge|llm-as-judge|judgeModel/);
    }
  });
});
