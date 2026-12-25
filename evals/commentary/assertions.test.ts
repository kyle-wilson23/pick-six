import { describe, expect, it } from "vitest";

import { QUIET_WEEK_SENTENCE } from "@/lib/commentary/quiet-week";

import { gradeCommentaryNote } from "./assertions";
import bannedPhrase from "./cases/banned-phrase";
import checkerLeak from "./cases/checker-leak";
import datedLoneScore from "./cases/dated-lone-score";
import lineCap from "./cases/line-cap";
import loneCurrentSeason from "./cases/lone-current-season";
import lonePastScore from "./cases/lone-past-score";
import lonePastScoreTwoPointWin from "./cases/lone-past-score-two-point-win";
import missingYearToDate from "./cases/missing-year-to-date";
import modelQuietWeek from "./cases/model-quiet-week";
import ordinaryOnePoint from "./cases/ordinary-one-point";
import ordinaryOnePointWent from "./cases/ordinary-one-point-went";
import padding from "./cases/padding";
import playingFor from "./cases/playing-for";
import quietWeek from "./cases/quiet-week";
import repeatedFact from "./cases/repeated-fact";
import sameWeekSkipped from "./cases/same-week-skipped";
import unnamedYears from "./cases/unnamed-years";
import yearToDateNotFirst from "./cases/year-to-date-not-first";
import { alice, digest, GOOD_PAST_SENTENCE, pastRow } from "./cases/_shared";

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
  lonePastScoreTwoPointWin,
  missingYearToDate,
  yearToDateNotFirst,
  sameWeekSkipped,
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

  it.each([
    "Colin scored a 2-point win on CLE in week 8 of 2024.",
    "Colin scored a 2 point win on CLE in week 8 of 2024.",
    "Colin had a 2-point win on CLE in week 8 of 2024.",
    "Colin had a two-point win on CLE in week 8 of 2024.",
  ])("fails the lone 2-point-win spelling %s", (sentence) => {
    const grade = gradeCommentaryNote([sentence], {
      digestYear: digest.year,
      digestWeek: digest.week,
      book: [
        pastRow({
          personId: "person-colin",
          userDisplayName: "Colin Heritage-Green",
          week: 8,
          teamAbbreviation: "CLE",
        }),
      ],
    });
    expect(grade.ok).toBe(false);
    expect(grade.failures.some((failure) => failure.mode === "lone-past-score")).toBe(true);
  });

  it.each([
    "Colin scored a 2-point win on CLE in week 8 of 2024, and again in 2022.",
    "Colin scored a 2-point win on CLE in week 8 of 2024 for the second straight week.",
    "Colin scored a 2-point win on CLE in week 8 of 2024, the highest of the year.",
    "Colin scored a 2-point win on CLE in week 8 of 2024, the lowest of the year.",
    "Colin scored a 2-point win on CLE in week 8 of 2024, the only such week.",
    "Colin, Alice, and Jack scored a 2-point win on CLE in week 8 of 2024.",
    "Four players scored a 2-point win on CLE in week 8 of 2024.",
    "The 2024 season had a 2-point win.",
    "Colin scored a two-point win on CLE.",
  ])("passes the 2-point-win exemption %s", (sentence) => {
    const colin = pastRow({
      personId: "person-colin",
      userDisplayName: "Colin Heritage-Green",
      week: 8,
      teamAbbreviation: "CLE",
    });
    const grade = gradeCommentaryNote([sentence], {
      digestYear: digest.year,
      digestWeek: digest.week,
      book: [colin, { ...colin, year: 2022 }],
    });
    expect(grade.ok).toBe(true);
  });

  it.each([
    "Weeks 1 through 4, 2026 sits beside 2024.",
    "Week 1 to 4, 2026 sits beside 2024.",
  ])("passes a year-to-date line written as %s", (sentence) => {
    const grade = gradeCommentaryNote([sentence], {
      digestYear: digest.year,
      digestWeek: digest.week,
      book: [alice, pastRow()],
    });
    expect(grade.ok).toBe(true);
  });

  it("passes a different-week line after year-to-date when no earlier year has the digest week", () => {
    const ytd = "Through week 4, 2026 sits beside 2024.";
    const differentWeek = "Alice's 2024 week 8 loss is on the book.";
    const grade = gradeCommentaryNote([ytd, differentWeek], {
      digestYear: digest.year,
      digestWeek: digest.week,
      book: [
        alice,
        pastRow({
          week: 8,
          outcome: "LOSS",
          points: 0,
          teamAbbreviation: null,
        }),
      ],
    });
    expect(grade.ok).toBe(true);
    expect(grade.failures.some((failure) => failure.mode === "same-week-skipped")).toBe(false);
  });
});
