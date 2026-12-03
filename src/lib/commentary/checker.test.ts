import { describe, expect, it } from "vitest";

import { confirmCommentaryLines } from "./checker";
import type { CommentaryLine } from "./line-schema";
import { QUIET_WEEK_SENTENCE } from "./quiet-week";
import type { CommentaryWeekViewRow } from "./week-view";

const digest = { year: 2026, week: 4 };

const alice: CommentaryWeekViewRow = {
  personId: "person-alice",
  userDisplayName: "Alice",
  year: digest.year,
  week: digest.week,
  outcome: "WIN",
  points: 2,
  teamAbbreviation: "BUF",
};

function line(overrides: Partial<CommentaryLine> = {}): CommentaryLine {
  return {
    sentence: "Alice took Buffalo for two.",
    personId: alice.personId,
    year: digest.year,
    week: digest.week,
    outcome: "WIN",
    points: 2,
    team: "BUF",
    ...overrides,
  };
}

describe("confirmCommentaryLines", () => {
  it("drops a comma form of the production template when the cell matches", () => {
    const sentence = "Kyle Wilson won in 2026, week 6, playing for NE with 1 points.";
    expect(confirmCommentaryLines([line({ sentence })], [alice], digest)).toEqual([]);
  });

  it("drops a tied single-result template when the cell matches", () => {
    const sentence = "Kyle Wilson tied in 2026 week 6 playing for NE with 0 points.";
    const tied: CommentaryWeekViewRow = { ...alice, outcome: "TIE", points: 0 };
    expect(
      confirmCommentaryLines([line({ sentence, outcome: "TIE", points: 0 })], [tied], digest),
    ).toEqual([]);
  });

  it("keeps a longer sentence that names a second year", () => {
    const sentence =
      "Kyle Wilson won in 2026 week 6 playing for NE with 1 points, and he did the same in 2024.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 6 };
    expect(confirmCommentaryLines([line({ sentence })], [alice, prior], digest)).toEqual([
      sentence,
    ]);
  });

  it("drops the production single-result template when the cell matches", () => {
    const production = "Kyle Wilson won in 2026 week 6 playing for NE with 1 points.";
    const singular = "Kyle Wilson won in 2026 week 6 playing for NE with 1 point.";
    const loss = "Gordo Ariss lost in 2026 week 3 playing for CIN with 0 points.";
    expect(confirmCommentaryLines([line({ sentence: production })], [alice], digest)).toEqual([]);
    expect(confirmCommentaryLines([line({ sentence: singular })], [alice], digest)).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: loss, outcome: "LOSS", points: 0, team: "CIN", week: 3 })],
        [{ ...alice, week: 3, outcome: "LOSS", points: 0, teamAbbreviation: "CIN" }],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops the on-team single-result template when the cited cell matches", () => {
    const sentence = "Webster Steele won in 2024 week 13 on TB for 1 point.";
    const prior: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 13,
      points: 1,
      teamAbbreviation: "TB",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, week: 13, points: 1, team: "TB" })],
        [alice, prior],
        digest,
      ),
    ).toEqual([]);
  });

  it("keeps a matching streak sentence unchanged", () => {
    const streak =
      "Alice won 4 weeks in a row to open 2026, weeks 1 through 4. Week 4 was a 2-point win on BUF.";
    expect(confirmCommentaryLines([line({ sentence: streak })], [alice], digest)).toEqual([streak]);
  });

  it("drops a bad sentence and does not rewrite it", () => {
    const bad = [
      "That belongs in the league history books.",
      "An all-time finish for Alice.",
      "Better than last year.",
    ];
    const confirmed = confirmCommentaryLines(
      bad.map((sentence) => line({ sentence })),
      [alice],
      digest,
    );
    expect(confirmed).toEqual([]);
  });

  it("keeps a named comparison whose years were read", () => {
    const sentence = "Alice's 2024 win showed up again in 2026.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 1 };
    expect(confirmCommentaryLines([line({ sentence })], [alice, prior], digest)).toEqual([
      sentence,
    ]);
  });

  it("keeps Alice's 2026 cell when 2024 is only on another person", () => {
    const sentence = "Alice's 2024 win showed up again in 2026.";
    const bob: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-bob",
      userDisplayName: "Bob",
      year: 2024,
      week: 1,
    };
    expect(confirmCommentaryLines([line({ sentence })], [alice, bob], digest)).toEqual([sentence]);
  });

  it("drops an unread year and does not rewrite it", () => {
    const sentence = "Alice's 2019 win showed up again in 2026.";
    expect(confirmCommentaryLines([line({ sentence })], [alice], digest)).toEqual([]);
  });

  it("drops a person, year, and week that the view does not contain", () => {
    expect(
      confirmCommentaryLines([line({ year: 2025 }), line({ week: 3 })], [alice], digest),
    ).toEqual([]);
  });

  it("keeps a matching history cell that is not the digest week", () => {
    const sentence = "Alice's 2024 loss is on the book.";
    const history: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 7,
      outcome: "LOSS",
      points: 0,
      teamAbbreviation: null,
    };
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence,
            year: 2024,
            week: 7,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
          line({ year: 2018, week: 1 }),
        ],
        [history],
        digest,
      ),
    ).toEqual([sentence]);
  });

  it("matches a missing team only when the line names no team", () => {
    const row: CommentaryWeekViewRow = { ...alice, teamAbbreviation: null };
    const sentence = "Alice's result had no team.";
    expect(confirmCommentaryLines([line({ sentence, team: null })], [row], digest)).toEqual([
      sentence,
    ]);
    expect(confirmCommentaryLines([line({ sentence, team: undefined })], [row], digest)).toEqual([
      sentence,
    ]);
    expect(confirmCommentaryLines([line({ team: "BUF" })], [row], digest)).toEqual([]);
  });

  it("keeps at most three confirmed sentences", () => {
    const rows: CommentaryWeekViewRow[] = [
      alice,
      { ...alice, personId: "p2" },
      { ...alice, personId: "p3" },
      { ...alice, personId: "p4" },
    ];
    const confirmed = confirmCommentaryLines(
      rows.map((row, index) =>
        line({
          personId: row.personId,
          sentence: `Line ${index}.`,
        }),
      ),
      rows,
      digest,
    );
    expect(confirmed).toEqual(["Line 0.", "Line 1.", "Line 2."]);
  });

  it("does not pad a single match out to three lines", () => {
    const sentence = "Alice took Buffalo for two.";
    const confirmed = confirmCommentaryLines(
      [line({ sentence }), line({ points: 0 }), line({ personId: "missing" })],
      [alice],
      digest,
    );
    expect(confirmed).toEqual([sentence]);
  });

  it("drops a cell mismatch", () => {
    expect(
      confirmCommentaryLines(
        [
          line({ outcome: "LOSS" }),
          line({ points: 1 }),
          line({ team: "NYJ" }),
          line({ team: undefined }),
        ],
        [alice],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops the quiet-week sentence and keeps a this-year sentence", () => {
    const sentence = "Alice did it this year.";
    expect(
      confirmCommentaryLines(
        [line({ sentence: QUIET_WEEK_SENTENCE }), line({ sentence })],
        [alice],
        digest,
      ),
    ).toEqual([sentence]);
  });

  it("drops league history even when the sentence names a year", () => {
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 1 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: "This is league history from 2024." })],
        [alice, prior],
        digest,
      ),
    ).toEqual([]);
  });

  it("keeps a 2022 and 2024 comparison and drops the gap year and a banned phrase", () => {
    const y2022: CommentaryWeekViewRow = {
      ...alice,
      year: 2022,
      week: 1,
      outcome: "WIN",
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2024: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 2,
      outcome: "LOSS",
      points: 0,
      teamAbbreviation: null,
    };
    const kept = "Alice's 2022 win showed up again in 2024.";
    const cited = {
      year: 2022,
      week: 1,
      outcome: "WIN" as const,
      points: 1,
      team: "KC",
    };

    expect(
      confirmCommentaryLines(
        [
          line({ sentence: kept, ...cited }),
          line({ sentence: "Alice's 2022 win showed up again in 2023.", ...cited }),
          line({ sentence: "This is league history from 2022.", ...cited }),
          line({ sentence: "An all-time mark in 2022.", ...cited }),
        ],
        [y2022, y2024],
        digest,
      ),
    ).toEqual([kept]);
  });
});
