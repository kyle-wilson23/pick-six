import { CommentaryRunStatus } from "@prisma/client";
import { expect } from "vitest";
import { describeEval } from "vitest-evals";

import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

import { formatCommentaryGrade, gradeCommentaryNote } from "./assertions";
import { commentaryHarness } from "./harness";
import { loadCommentaryGoldenCases } from "./load-cases";

const fixtureMode = process.env.COMMENTARY_EVAL_MODE === "fixture";
const cases = await loadCommentaryGoldenCases();

if (cases.length === 0) {
  throw new Error("no golden cases found under evals/commentary/cases");
}

describeEval("weekly commentary golden set", { harness: commentaryHarness }, (it) => {
  for (const goldenCase of cases) {
    it(goldenCase.name, async ({ run }) => {
      const context = {
        digestYear: goldenCase.digest.year,
        digestWeek: goldenCase.digest.week,
        book: goldenCase.book,
      };

      if (fixtureMode) {
        const fixtureGrade = gradeCommentaryNote(goldenCase.note, context);
        if (goldenCase.expected === "fail") {
          expect(
            fixtureGrade.ok,
            `known bad note was accepted: ${formatCommentaryGrade(fixtureGrade)}`,
          ).toBe(false);
          expect(fixtureGrade.failures.some((failure) => failure.mode === goldenCase.failureMode)).toBe(
            true,
          );
        } else {
          expect(fixtureGrade.ok, formatCommentaryGrade(fixtureGrade)).toBe(true);
        }
      }

      const result = await run(goldenCase);
      const stored = result.output ?? [];
      expect(result.artifacts?.storedStatus).toBe(CommentaryRunStatus.COMPLETED);
      expect(stored.length).toBeGreaterThan(0);
      expect(Number(result.artifacts?.generateTextCalls ?? 0)).toBeGreaterThan(0);
      if (goldenCase.name === "quiet-week") {
        expect(stored).toEqual([QUIET_WEEK_SENTENCE]);
      }
      const storedGrade = gradeCommentaryNote(stored, context);
      expect(storedGrade.ok, formatCommentaryGrade(storedGrade)).toBe(true);

      if (fixtureMode) {
        expect(result.artifacts?.mode).toBe("fixture");
      }
    });
  }
});
