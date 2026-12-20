import type { CommentaryLine } from "@/lib/commentary/line-schema";
import type { CommentaryWeekViewRow } from "@/lib/commentary/week-view";

export const digest = { year: 2026, week: 4 };

export const alice: CommentaryWeekViewRow = {
  personId: "person-alice",
  userDisplayName: "Alice",
  year: digest.year,
  week: digest.week,
  outcome: "WIN",
  points: 2,
  teamAbbreviation: "BUF",
};

export function pastRow(
  overrides: Partial<CommentaryWeekViewRow> = {},
): CommentaryWeekViewRow {
  return { ...alice, year: 2024, ...overrides };
}

export function lineFrom(
  row: CommentaryWeekViewRow,
  sentence: string,
  overrides: Partial<CommentaryLine> = {},
): CommentaryLine {
  return {
    sentence,
    personId: row.personId,
    year: row.year,
    week: row.week,
    outcome: row.outcome,
    points: row.points,
    team: row.teamAbbreviation,
    count: null,
    ...overrides,
  };
}

export const GOOD_PAST_SENTENCE =
  "Alice won 4 weeks in a row to open 2024, weeks 1 through 4. Week 4 was a 2-point win on BUF.";
