import { describe, expect, it } from "vitest";

import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

import { gradeCommentaryNote } from "./assertions";
import bannedPhrase from "./cases/banned-phrase";
import checkerLeak from "./cases/checker-leak";
import datedLoneScore from "./cases/dated-lone-score";
import lineCap from "./cases/line-cap";
import loneCurrentSeason from "./cases/lone-current-season";
import lonePastScore from "./cases/lone-past-score";
import modelQuietWeek from "./cases/model-quiet-week";
import ordinaryOnePoint from "./cases/ordinary-one-point";
import ordinaryOnePointWent from "./cases/ordinary-one-point-went";
import padding from "./cases/padding";
import playingFor from "./cases/playing-for";
import quietWeek from "./cases/quiet-week";
import repeatedFact from "./cases/repeated-fact";
import unnamedYears from "./cases/unnamed-years";
import { GOOD_PAST_SENTENCE } from "./cases/_shared";

const failCases = [
  lineCap,
  padding,
  bannedPhrase,
  unnamedYears,
  modelQuietWeek,
  loneCurrentSeason,
  checkerLeak,
  repeatedFact,
  datedLoneScore,
  lonePastScore,
  ordinaryOnePoint,
  ordinaryOnePointWent,
  playingFor,
];

describe("gradeCommentaryNote", () => {
  it("passes the exact quiet-week sentence after a normal empty finish", () => {
    const grade = gradeCommentaryNote(quietWeek.note, {
      digestYear: quietWeek.digest.year,
      digestWeek: quietWeek.digest.week,
      book: quietWeek.book,
    });
    expect(quietWeek.note).toEqual([QUIET_WEEK_SENTENCE]);
    expect(grade.ok).toBe(true);
  });

  it("fails an empty sentences array", () => {
    expect(gradeCommentaryNote([]).ok).toBe(false);
  });

  it("passes a checker-valid past-season streak", () => {
    const grade = gradeCommentaryNote([GOOD_PAST_SENTENCE], {
      digestYear: 2026,
      digestWeek: 4,
    });
    expect(grade.ok).toBe(true);
  });

  it.each(failCases)("fails the $name note because that bad note was accepted", (goldenCase) => {
    const grade = gradeCommentaryNote(goldenCase.note, {
      digestYear: goldenCase.digest.year,
      digestWeek: goldenCase.digest.week,
      book: goldenCase.book,
    });
    expect(grade.ok).toBe(false);
    expect(grade.failures.some((failure) => failure.mode === goldenCase.failureMode)).toBe(true);
  });
});
