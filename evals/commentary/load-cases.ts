import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import type { CommentaryGoldenCase } from "./case-types";

const CASES_DIR = join(dirname(fileURLToPath(import.meta.url)), "cases");

function isGoldenCase(value: unknown): value is CommentaryGoldenCase {
  if (value == null || typeof value !== "object") return false;
  const candidate = value as Partial<CommentaryGoldenCase>;
  return (
    typeof candidate.name === "string" &&
    typeof candidate.failureMode === "string" &&
    (candidate.expected === "pass" || candidate.expected === "fail") &&
    candidate.digest != null &&
    Array.isArray(candidate.book) &&
    Array.isArray(candidate.note) &&
    Array.isArray(candidate.fixtureLines)
  );
}

/** Load every repo case file. A new file under cases/ is picked up on the next eval run. */
export async function loadCommentaryGoldenCases(): Promise<CommentaryGoldenCase[]> {
  const files = readdirSync(CASES_DIR)
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && !file.startsWith("_"))
    .sort();
  const cases: CommentaryGoldenCase[] = [];
  for (const file of files) {
    const loaded = (await import(pathToFileURL(join(CASES_DIR, file)).href)) as {
      default?: unknown;
      goldenCase?: unknown;
    };
    const value = loaded.default ?? loaded.goldenCase;
    if (!isGoldenCase(value)) {
      throw new Error(`golden case ${file} is missing required fields`);
    }
    cases.push(value);
  }
  return cases;
}
