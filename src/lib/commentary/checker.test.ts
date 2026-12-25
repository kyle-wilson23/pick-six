import { describe, expect, it } from "vitest";

import {
  confirmCommentaryLineRecords,
  confirmCommentaryLines,
} from "./checker";
import type { CommentaryLine, CountClaim } from "./line-schema";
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
    count: null,
    ...overrides,
  };
}

describe("confirmCommentaryLines", () => {
  it("drops a comma form of the production template when the cell matches", () => {
    const sentence = "Kyle Wilson won in 2024, week 6, playing for NE with 1 points.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(confirmCommentaryLines([line({ sentence, year: 2024 })], [prior], digest)).toEqual([]);
  });

  it("drops a tied single-result template when the cell matches", () => {
    const sentence = "Kyle Wilson tied in 2024 week 6 playing for NE with 0 points.";
    const tied: CommentaryWeekViewRow = { ...alice, year: 2024, outcome: "TIE", points: 0 };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, outcome: "TIE", points: 0 })],
        [tied],
        digest,
      ),
    ).toEqual([]);
  });

  it("keeps a longer sentence that names the digest year beside an earlier year", () => {
    const ytd = "Through week 4, 2026 sits beside 2024.";
    const sentence = "Across 2024 and 2026, Kyle Wilson scored 2 points in week 4 on BUF.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: ytd }), line({ sentence, year: 2024 })],
        [alice, prior],
        digest,
      ),
    ).toEqual([ytd, sentence]);
  });

  it("drops the production single-result template when a second year is named", () => {
    const sentence =
      "Kyle Wilson won in 2026 week 4 playing for NE with 1 points, and he did the same in 2024.";
    const prior: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      points: 1,
      teamAbbreviation: "NE",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, points: 1, team: "NE" })],
        [alice, prior],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops the production single-result template when the cell matches", () => {
    const production = "Kyle Wilson won in 2024 week 6 playing for NE with 1 points.";
    const singular = "Kyle Wilson won in 2024 week 6 playing for NE with 1 point.";
    const loss = "Gordo Ariss lost in 2024 week 3 playing for CIN with 0 points.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines([line({ sentence: production, year: 2024 })], [prior], digest),
    ).toEqual([]);
    expect(
      confirmCommentaryLines([line({ sentence: singular, year: 2024 })], [prior], digest),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: loss, year: 2024, outcome: "LOSS", points: 0, team: "CIN", week: 3 })],
        [{ ...prior, week: 3, outcome: "LOSS", points: 0, teamAbbreviation: "CIN" }],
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

  it("drops a one-week restatement that names the team with a pick phrase", () => {
    const prior: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      points: 1,
      teamAbbreviation: "NE",
    };
    for (const sentence of [
      "Kyle won in 2024 week 6 with NE for 1 point.",
      "Kyle won in 2024 week 6 using NE for 1 point.",
      "Kyle won in 2024 week 6 by selecting NE for 1 point.",
      "Kyle won in 2024 week 6 picked NE for 1 point.",
      "Kyle won in 2024 week 6 played for NE with 1 point.",
      "Kyle won in 2024 week 6 plays for NE with 1 point.",
      "Kyle won in 2024 week 6 playing for NE for 1 point.",
      "Kyle won in 2024 week 6 with NE with 1 point.",
    ]) {
      expect(
        confirmCommentaryLines(
          [line({ sentence, year: 2024, points: 1, team: "NE" })],
          [prior],
          digest,
        ),
      ).toEqual([]);
    }
  });

  it("keeps a longer fact that already says with", () => {
    const rows: CommentaryWeekViewRow[] = [2022, 2024].map((year) => ({
      ...alice,
      year,
      points: 2,
      teamAbbreviation: "LAC",
    }));
    for (const sentence of [
      "Kyle scored 2 points with LAC in 2022 and 2024.",
      "Kyle scored 2 points using LAC in 2022 and 2024.",
      "Kyle scored 2 points by selecting LAC in 2022 and 2024.",
      "Kyle picked LAC and scored 2 points in 2022 and 2024.",
      "Kyle scored 2 points on LAC in 2022 and 2024.",
    ]) {
      expect(
        confirmCommentaryLines(
          [line({ sentence, year: 2022, points: 2, team: "LAC" })],
          rows,
          digest,
        ),
      ).toEqual([sentence]);
    }
  });

  it("drops a scored one-week line that names the team with a pick phrase", () => {
    const sentence = "Kyle scored 1 point with NE in week 6 of 2024.";
    const prior: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      points: 1,
      teamAbbreviation: "NE",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, points: 1, team: "NE" })],
        [prior],
        digest,
      ),
    ).toEqual([]);
  });

  it("stores a longer playing-for fact with the pick phrase", () => {
    const rows: CommentaryWeekViewRow[] = [2022, 2024].map((year) => ({
      ...alice,
      year,
      points: 2,
      teamAbbreviation: "LAC",
    }));
    for (const phrase of ["playing for", "played for", "plays for"]) {
      const sentence = `Kyle scored 2 points ${phrase} LAC in 2022 and 2024.`;
      expect(
        confirmCommentaryLines(
          [line({ sentence, year: 2022, points: 2, team: "LAC" })],
          rows,
          digest,
        ),
      ).toEqual(["Kyle scored 2 points with LAC in 2022 and 2024."]);
    }
  });

  it("capitalizes with when playing for starts the sentence", () => {
    const sentence = "Playing for LAC, Kyle scored 2 points in 2022 and 2024.";
    const rows: CommentaryWeekViewRow[] = [2022, 2024].map((year) => ({
      ...alice,
      year,
      points: 2,
      teamAbbreviation: "LAC",
    }));
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2022, points: 2, team: "LAC" })],
        rows,
        digest,
      ),
    ).toEqual(["With LAC, Kyle scored 2 points in 2022 and 2024."]);
  });

  it("drops a streak sentence that names the digest year", () => {
    const streak =
      "Alice won 4 weeks in a row to open 2026, weeks 1 through 4. Week 4 was a 2-point win on BUF.";
    expect(confirmCommentaryLines([line({ sentence: streak })], [alice], digest)).toEqual([]);
  });

  it("keeps a past-season streak that names only an earlier year", () => {
    const streak =
      "Alice won 4 weeks in a row to open 2024, weeks 1 through 4. Week 7 was a 2-point win on BUF.";
    const past: CommentaryWeekViewRow = { ...alice, year: 2024, week: 7 };
    expect(
      confirmCommentaryLines([line({ sentence: streak, year: 2024, week: 7 })], [past], digest),
    ).toEqual([streak]);
  });

  it("drops a bad sentence and does not rewrite it", () => {
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    const bad = [
      "That belongs in the league history books.",
      "An all-time finish for Alice.",
      "Better than last year.",
    ];
    const confirmed = confirmCommentaryLines(
      bad.map((sentence) => line({ sentence, year: 2024 })),
      [past],
      digest,
    );
    expect(confirmed).toEqual([]);
  });

  it("keeps a comparison that names the digest year beside an earlier year", () => {
    const ytd = "Through week 4, 2026 sits beside 2024.";
    const sameWeek = "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF.";
    const sentence = "Alice's 2024 win showed up again in 2026.";
    const priorWeek1: CommentaryWeekViewRow = { ...alice, year: 2024, week: 1 };
    const priorWeek4: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines(
        [
          line({ sentence: ytd }),
          line({ sentence: sameWeek, year: 2024 }),
          line({ sentence, year: 2024, week: 1 }),
        ],
        [alice, priorWeek1, priorWeek4],
        digest,
      ),
    ).toEqual([ytd, sameWeek, sentence]);
  });

  it("keeps a current-year citation through the digest week when the sentence also names an earlier year", () => {
    const ytd = "Through week 4, 2026 sits beside 2024.";
    const sentence = "Across 2024 and 2026, Alice scored 2 points in week 4.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: ytd, year: 2024 }), line({ sentence })],
        [alice, prior],
        digest,
      ),
    ).toEqual([ytd, sentence]);
  });

  it("drops a current-season citation after the digest week even beside an earlier year", () => {
    const sentence = "Alice's 2024 win showed up again in 2026.";
    const later: CommentaryWeekViewRow = { ...alice, week: 6 };
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 6 };
    expect(
      confirmCommentaryLines([line({ sentence, week: 6 })], [alice, later, prior], digest),
    ).toEqual([]);
  });

  it("drops a span that names the digest year when that year is only after the digest week", () => {
    const sentence = "Alice's 2024 win showed up again in 2026.";
    const later: CommentaryWeekViewRow = { ...alice, week: 6 };
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 1 };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, week: 1 })],
        [later, prior],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops an unread year and does not rewrite it", () => {
    const sentence = "Alice's 2019 win showed up again in 2024.";
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(confirmCommentaryLines([line({ sentence, year: 2024 })], [past], digest)).toEqual([]);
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
    const row: CommentaryWeekViewRow = { ...alice, year: 2024, teamAbbreviation: null };
    const sentence = "Alice's result had no team.";
    expect(
      confirmCommentaryLines([line({ sentence, year: 2024, team: null })], [row], digest),
    ).toEqual([sentence]);
    expect(
      confirmCommentaryLines([line({ sentence, year: 2024, team: undefined })], [row], digest),
    ).toEqual([sentence]);
    expect(confirmCommentaryLines([line({ year: 2024, team: "BUF" })], [row], digest)).toEqual([]);
  });

  it("keeps at most three confirmed sentences", () => {
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    const rows: CommentaryWeekViewRow[] = [
      past,
      { ...past, personId: "p2", teamAbbreviation: "NE" },
      { ...past, personId: "p3", teamAbbreviation: "DAL" },
      { ...past, personId: "p4", teamAbbreviation: "PHI" },
    ];
    const confirmed = confirmCommentaryLines(
      rows.map((row, index) =>
        line({
          personId: row.personId,
          team: row.teamAbbreviation,
          year: 2024,
          sentence: `Line ${index}.`,
        }),
      ),
      rows,
      digest,
    );
    expect(confirmed).toEqual(["Line 0.", "Line 1.", "Line 2."]);
  });

  it("does not pad a single match out to three lines", () => {
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    const sentence = "Alice took Buffalo for two.";
    const confirmed = confirmCommentaryLines(
      [
        line({ sentence, year: 2024 }),
        line({ sentence, year: 2024, points: 0 }),
        line({ sentence, year: 2024, personId: "missing" }),
      ],
      [past],
      digest,
    );
    expect(confirmed).toEqual([sentence]);
  });

  it("drops a cell mismatch", () => {
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines(
        [
          line({ year: 2024, outcome: "LOSS" }),
          line({ year: 2024, points: 1 }),
          line({ year: 2024, team: "NYJ" }),
          line({ year: 2024, team: undefined }),
        ],
        [past],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops the quiet-week sentence and a this-year sentence", () => {
    const sentence = "Alice did it this year.";
    const past: CommentaryWeekViewRow = { ...alice, year: 2024 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: QUIET_WEEK_SENTENCE, year: 2024 }), line({ sentence })],
        [alice, past],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops a cited digest-year cell when the sentence does not name the year", () => {
    const sentence = "Alice took Buffalo for two.";
    expect(confirmCommentaryLines([line({ sentence })], [alice], digest)).toEqual([]);
  });

  it("drops a current-season score on the digest year", () => {
    const sentence = "Troy Wefers scored 2 points on ARI in week 6 of 2026.";
    const troy: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-troy",
      userDisplayName: "Troy Wefers",
      year: 2026,
      week: 6,
      teamAbbreviation: "ARI",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, personId: troy.personId, year: 2026, week: 6, team: "ARI" })],
        [troy],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops a current-season pattern that names the digest year", () => {
    const sentence = "In week 7 of 2026, four players scored 2 points on NYG.";
    const row: CommentaryWeekViewRow = { ...alice, week: 7, teamAbbreviation: "NYG" };
    expect(
      confirmCommentaryLines([line({ sentence, week: 7, team: "NYG" })], [row], digest),
    ).toEqual([]);
  });

  it("drops a lone past score of one person in one week of one year", () => {
    const sentence = "Colin Heritage-Green scored 2 points on CLE in week 8 of 2024.";
    const colin: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-colin",
      userDisplayName: "Colin Heritage-Green",
      year: 2024,
      week: 8,
      teamAbbreviation: "CLE",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, personId: colin.personId, year: 2024, week: 8, team: "CLE" })],
        [colin],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops the stored Colin 2-point-win paraphrase and the listed spellings", () => {
    const colin: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-colin",
      userDisplayName: "Colin Heritage-Green",
      year: 2024,
      week: 8,
      teamAbbreviation: "CLE",
    };
    const cited = line({ personId: colin.personId, year: 2024, week: 8, team: "CLE" });
    for (const sentence of [
      "Colin scored a 2-point win on CLE in week 8 of 2024.",
      "Colin scored a 2 point win on CLE in week 8 of 2024.",
      "Colin had a 2-point win on CLE in week 8 of 2024.",
      "Colin had a two-point win on CLE in week 8 of 2024.",
    ]) {
      expect(confirmCommentaryLines([{ ...cited, sentence }], [colin], digest)).toEqual([]);
    }
  });

  it("keeps a 2-point-win claim that names a second year, a streak, a high, a low, only, several people, or a crowd", () => {
    const colin: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-colin",
      userDisplayName: "Colin Heritage-Green",
      year: 2024,
      week: 8,
      teamAbbreviation: "CLE",
    };
    const y2022: CommentaryWeekViewRow = { ...colin, year: 2022 };
    const cited = line({ personId: colin.personId, year: 2024, week: 8, team: "CLE" });
    const secondYear =
      "Colin scored a 2-point win on CLE in week 8 of 2024, and again in 2022.";
    const streak =
      "Colin scored a 2-point win on CLE in week 8 of 2024 for the second straight week.";
    const high = "Colin scored a 2-point win on CLE in week 8 of 2024, the highest of the year.";
    const low = "Colin scored a 2-point win on CLE in week 8 of 2024, the lowest of the year.";
    const only = "Colin scored a 2-point win on CLE in week 8 of 2024, the only such week.";
    const names = "Colin, Alice, and Jack scored a 2-point win on CLE in week 8 of 2024.";
    const crowd = "Four players scored a 2-point win on CLE in week 8 of 2024.";
    expect(
      confirmCommentaryLines([{ ...cited, sentence: secondYear }], [colin, y2022], digest),
    ).toEqual([secondYear]);
    for (const sentence of [streak, high, low, only, names, crowd]) {
      expect(confirmCommentaryLines([{ ...cited, sentence }], [colin], digest)).toEqual([
        sentence,
      ]);
    }
  });

  it("keeps a 2-point-win sentence that does not name one week and one year", () => {
    const colin: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-colin",
      userDisplayName: "Colin Heritage-Green",
      year: 2024,
      week: 8,
      teamAbbreviation: "CLE",
    };
    const cited = line({ personId: colin.personId, year: 2024, week: 8, team: "CLE" });
    for (const sentence of [
      "The 2024 season had a 2-point win.",
      "Colin scored a two-point win on CLE.",
    ]) {
      expect(confirmCommentaryLines([{ ...cited, sentence }], [colin], digest)).toEqual([
        sentence,
      ]);
    }
  });

  describe("date-first lone score", () => {
    const wk10: CommentaryWeekViewRow = { ...alice, year: 2022, week: 10, teamAbbreviation: "WAS" };
    const cited = line({ year: 2022, week: 10, points: 2, team: "WAS" });

    it("drops the same sentence for Jack, Gordo, and Scott", () => {
      for (const name of ["Jack", "Gordo", "Scott"]) {
        const sentence = `In 2022 week 10, ${name} scored 2 points on WAS.`;
        expect(confirmCommentaryLines([{ ...cited, sentence }], [wk10], digest)).toEqual([]);
      }
    });

    it("drops any point total, comma variants, and every team verb", () => {
      const sentences = [
        "In 2022 week 10, Jack scored 3 points on WAS.",
        "In 2022, week 10, Jack scored 3 points with WAS.",
        "In 2022, week 10, Jack scored 3 points using WAS.",
        "In 2022 week 10, Jack scored 1 point by selecting WAS.",
        "In 2022, week 10, Jack scored 3 points picked WAS.",
        "2022 week 10, Jack scored 2 points on WAS.",
        "In 2022 week 10, Kyle Wilson scored 2 points on WAS.",
      ];
      for (const sentence of sentences) {
        const row = { ...wk10, points: sentence.includes("1 point ") ? 1 : sentence.includes("3 points") ? 3 : 2 };
        const c = { ...cited, points: row.points };
        expect(confirmCommentaryLines([{ ...c, sentence }], [row], digest)).toEqual([]);
      }
    });

    it("keeps the grouped-players sentence as written", () => {
      const sentence =
        "In 2022 week 10, four players scored 2 points on WAS. That is the only week in the loaded years with four 2-point results.";
      expect(confirmCommentaryLines([{ ...cited, sentence }], [wk10], digest)).toEqual([sentence]);
    });

    it("keeps a name list sharing the score as written", () => {
      const sentence = "In 2022 week 10, Jack, Gordo, and Scott scored 2 points on WAS.";
      expect(confirmCommentaryLines([{ ...cited, sentence }], [wk10], digest)).toEqual([sentence]);
    });

    it("keeps a date-first sentence naming a second year, a streak, a high, or a low", () => {
      const y2024: CommentaryWeekViewRow = { ...wk10, year: 2024 };
      const second = "In 2022 week 10, Jack scored 2 points on WAS, as in 2024.";
      const streak = "In 2022 week 10, Jack scored 2 points on WAS for the second straight week.";
      const high = "In 2022 week 10, Jack scored 2 points on WAS, the highest of the year.";
      const low = "In 2022 week 10, Jack scored 2 points on WAS, the lowest of the year.";
      expect(
        confirmCommentaryLines([{ ...cited, sentence: second }], [wk10, y2024], digest),
      ).toEqual([second]);
      for (const sentence of [streak, high, low]) {
        expect(confirmCommentaryLines([{ ...cited, sentence }], [wk10], digest)).toEqual([sentence]);
      }
    });

    it("does not drop a sentence with no team through this form", () => {
      const sentence = "In 2022 week 10, Jack scored 2 points.";
      const noTeam: CommentaryWeekViewRow = { ...wk10, teamAbbreviation: null };
      expect(
        confirmCommentaryLines([{ ...cited, sentence, team: null }], [noTeam], digest),
      ).toEqual([sentence]);
    });

    it("frees the slots: three lone copies then two valid lines confirm the two", () => {
      const rows: CommentaryWeekViewRow[] = [
        wk10,
        { ...alice, year: 2024, week: 4, teamAbbreviation: "BUF" },
        { ...alice, year: 2023, week: 4, teamAbbreviation: "BUF" },
      ];
      const copies = ["Jack", "Gordo", "Scott"].map((name) => ({
        ...cited,
        sentence: `In 2022 week 10, ${name} scored 2 points on WAS.`,
      }));
      const validA = "Alice's 2024 week 4 pick of BUF matched her 2023 pick.";
      const validB = "Alice's 2023 week 4 pick of BUF is the same team as in 2024.";
      const result = confirmCommentaryLines(
        [
          ...copies,
          line({ sentence: validA, year: 2024, week: 4, points: 2, team: "BUF" }),
          line({ sentence: validB, year: 2023, week: 4, points: 2, team: "BUF" }),
        ],
        rows,
        digest,
      );
      expect(result).toEqual([validA, validB]);
    });
  });

  it("keeps a scored template that also names a second past year on the view", () => {
    const sentence =
      "Colin Heritage-Green scored 2 points on CLE in week 8 of 2024, and again in 2022.";
    const y2024: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-colin",
      year: 2024,
      week: 8,
      teamAbbreviation: "CLE",
    };
    const y2022: CommentaryWeekViewRow = { ...y2024, year: 2022 };
    expect(
      confirmCommentaryLines(
        [line({ sentence, personId: y2024.personId, year: 2024, week: 8, team: "CLE" })],
        [y2024, y2022],
        digest,
      ),
    ).toEqual([sentence]);
  });

  it("drops an ordinary crowd of 1-point picks in one week", () => {
    const sentence =
      "In 2021 week 14, players like Gordo, Alex, Ben, Kevin, Kyle, and Jordan scored 1 point with various teams, marking a notable week in that year.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "KC",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2021, week: 14, points: 1, team: "KC" })],
        [past],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops a same-team 1-point crowd and a name list without the word players", () => {
    const sameTeam = "Four players scored 1 point on KC in week 14 of 2021.";
    const names = "Gordo, Alex, Ben, and Kyle scored 1 point on KC in 2021 week 14.";
    const various = "Kyle scored 1 point with various teams in 2021 week 14.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "KC",
    };
    const cited = line({ year: 2021, week: 14, points: 1, team: "KC" });
    expect(
      confirmCommentaryLines([line({ ...cited, sentence: sameTeam })], [past], digest),
    ).toEqual([]);
    expect(
      confirmCommentaryLines([line({ ...cited, sentence: names })], [past], digest),
    ).toEqual([]);
    expect(
      confirmCommentaryLines([line({ ...cited, sentence: various })], [past], digest),
    ).toEqual([]);
  });

  it("drops one or two named people who scored 1 point in one week", () => {
    const joined =
      "In 2021 week 14, Gordo scored 1 point with LAC and Alex scored 1 point with LAC, marking a notable week in that year.";
    const oneVerb =
      "In 2021 week 14, Gordo and Alex scored 1 point on LAC, marking a notable week in that year.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "LAC",
    };
    const cited = line({ year: 2021, week: 14, points: 1, team: "LAC" });
    expect(
      confirmCommentaryLines([line({ ...cited, sentence: joined })], [past], digest),
    ).toEqual([]);
    expect(
      confirmCommentaryLines([line({ ...cited, sentence: oneVerb })], [past], digest),
    ).toEqual([]);
  });

  it("drops one named person or a crowd who got 1 point, whatever the scoring verb", () => {
    const one = "In 2021 week 14, Gordo scored 1 point with LAC, marking a notable week in that year.";
    const crowdVerb = "Four players got 1 point on LAC in week 14 of 2021.";
    const eachVerb = "In 2021 week 14, Gordo and Alex each took 1 point on LAC.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "LAC",
    };
    const cited = line({ year: 2021, week: 14, points: 1, team: "LAC" });
    for (const sentence of [one, crowdVerb, eachVerb]) {
      expect(confirmCommentaryLines([line({ ...cited, sentence })], [past], digest)).toEqual([]);
    }
  });

  it("keeps a margin of 1 point and a two-year 1-point sentence", () => {
    const margins = [
      "Kyle won 2021 by 1 point over Gordo.",
      "Alex had a 1 point gap on Gordo in 2021.",
      "Gordo finished 2021 behind Kyle with 1 point to make up.",
      "Kyle took a 1 point lead in 2021.",
    ];
    const twoYears = "Gordo scored 1 point on KC in 2022 week 8 and in 2024.";
    const y2021: CommentaryWeekViewRow = { ...alice, year: 2021, week: 14, points: 1, teamAbbreviation: "KC" };
    const y2022: CommentaryWeekViewRow = {
      ...alice,
      year: 2022,
      week: 8,
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2024: CommentaryWeekViewRow = { ...y2022, year: 2024 };
    for (const margin of margins) {
      expect(
        confirmCommentaryLines(
          [line({ sentence: margin, year: 2021, week: 14, points: 1, team: "KC" })],
          [y2021],
          digest,
        ),
      ).toEqual([margin]);
    }
    expect(
      confirmCommentaryLines(
        [line({ sentence: twoYears, year: 2022, week: 8, points: 1, team: "KC" })],
        [y2022, y2024],
        digest,
      ),
    ).toEqual([twoYears]);
  });

  it("keeps a 1-point scorer that sits in a miss week, a streak, a high or low, or two weeks", () => {
    const sentences = [
      "Gordo scored 1 point in 2021 week 14 after he missed week 13.",
      "In 2021 week 14, Gordo scored 1 point while five others had misses.",
      "Gordo scored 1 point in each of five weeks of 2021.",
      "Gordo scored 1 point in 2021 week 14, a season low.",
      "Gordo scored 1 point in 2021 week 14, the season high for him.",
      "Gordo scored 1 point in 2021 week 3 and again in week 9.",
      "In 2021 week 14, Gordo scored 1 point and Alex scored 3 points.",
    ];
    const y2021: CommentaryWeekViewRow = { ...alice, year: 2021, week: 14, points: 1, teamAbbreviation: "KC" };
    const cited = line({ year: 2021, week: 14, points: 1, team: "KC" });
    for (const sentence of sentences) {
      expect(confirmCommentaryLines([line({ ...cited, sentence })], [y2021], digest)).toEqual([sentence]);
    }
  });

  it("keeps a 1-point mention that is a streak, a low, a miss week, a 2-point crowd, or two years", () => {
    const streak = "Players ran a five-week streak of 1 point in 2024.";
    const low = "Four players scored 1 point in week 14, the low for 2021.";
    const misses = "In 2021 week 14, six players scored 0 points.";
    const twos = "Four players scored 2 points on KC, and one player scored 1 point, in week 14 of 2021.";
    const across = "Across 2022 and 2024, players scored 1 point in week 8 on KC.";
    const y2021: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2024: CommentaryWeekViewRow = { ...y2021, year: 2024, week: 8 };
    const y2022: CommentaryWeekViewRow = { ...y2024, year: 2022 };
    const miss: CommentaryWeekViewRow = { ...y2021, outcome: "LOSS", points: 0, teamAbbreviation: null };
    const two: CommentaryWeekViewRow = { ...y2021, points: 2 };
    expect(
      confirmCommentaryLines([line({ sentence: streak, year: 2024, week: 8, points: 1, team: "KC" })], [y2024], digest),
    ).toEqual([streak]);
    expect(
      confirmCommentaryLines([line({ sentence: low, year: 2021, week: 14, points: 1, team: "KC" })], [y2021], digest),
    ).toEqual([low]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: misses, year: 2021, week: 14, outcome: "LOSS", points: 0, team: null })],
        [miss],
        digest,
      ),
    ).toEqual([misses]);
    expect(
      confirmCommentaryLines([line({ sentence: twos, year: 2021, week: 14, points: 2, team: "KC" })], [two], digest),
    ).toEqual([twos]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: across, year: 2024, week: 8, points: 1, team: "KC" })],
        [y2022, y2024],
        digest,
      ),
    ).toEqual([across]);
  });

  it("drops stored went-1-point lines, hyphenated wins, and unlisted verbs", () => {
    const week16 =
      "In 2021 week 16, Gordo went 1 point with the team KC, marking a notable week in that year.";
    const week15 =
      "In week 15 of 2021, Gordo went 1 point with the team MIA, marking a notable week in that year.";
    const hyphenated = "Gordo had a one-point win with KC in 2021 week 16.";
    const unlisted = "Gordo logged 1 point with KC in 2021 week 16.";
    const scored =
      "In 2021 week 14, Gordo scored 1 point with LAC, marking a notable week in that year.";
    const kc16: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 16,
      points: 1,
      teamAbbreviation: "KC",
    };
    const mia15: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 15,
      points: 1,
      teamAbbreviation: "MIA",
    };
    const lac14: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "LAC",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence: week16, year: 2021, week: 16, points: 1, team: "KC" })],
        [kc16],
        digest,
      ),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: week15, year: 2021, week: 15, points: 1, team: "MIA" })],
        [mia15],
        digest,
      ),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: hyphenated, year: 2021, week: 16, points: 1, team: "KC" })],
        [kc16],
        digest,
      ),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: unlisted, year: 2021, week: 16, points: 1, team: "KC" })],
        [kc16],
        digest,
      ),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: scored, year: 2021, week: 14, points: 1, team: "LAC" })],
        [lac14],
        digest,
      ),
    ).toEqual([]);
  });

  it("keeps the matrix margin, two-year, and mixed 2-point sentences", () => {
    const margin = "Kyle won 2021 by 1 point over Gordo.";
    const twoYears = "Gordo scored 1 point on KC in 2022 week 8 and in 2024.";
    const mixed = "Four players scored 2 points on KC, and one player scored 1 point, in week 14 of 2021.";
    const y2021: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2022: CommentaryWeekViewRow = {
      ...alice,
      year: 2022,
      week: 8,
      points: 1,
      teamAbbreviation: "KC",
    };
    const y2024: CommentaryWeekViewRow = { ...y2022, year: 2024 };
    const two: CommentaryWeekViewRow = { ...y2021, points: 2 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: margin, year: 2021, week: 14, points: 1, team: "KC" })],
        [y2021],
        digest,
      ),
    ).toEqual([margin]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: twoYears, year: 2022, week: 8, points: 1, team: "KC" })],
        [y2022, y2024],
        digest,
      ),
    ).toEqual([twoYears]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: mixed, year: 2021, week: 14, points: 2, team: "KC" })],
        [two],
        digest,
      ),
    ).toEqual([mixed]);
  });

  it("keeps a 1-point crowd when the sentence is a wider claim", () => {
    const sentence = "2021 week 14 was the only week four players scored 1 point.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2021,
      week: 14,
      points: 1,
      teamAbbreviation: "KC",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2021, week: 14, points: 1, team: "KC" })],
        [past],
        digest,
      ),
    ).toEqual([sentence]);
  });

  it("keeps several players or people scoring on one team in a past year", () => {
    const players = "Four players scored 2 points on NYG in week 7 of 2024.";
    const people = "Two people scored 2 points on NYG in week 7 of 2024.";
    const past: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 7,
      teamAbbreviation: "NYG",
    };
    expect(
      confirmCommentaryLines([line({ sentence: players, year: 2024, week: 7, team: "NYG" })], [past], digest),
    ).toEqual([players]);
    expect(
      confirmCommentaryLines([line({ sentence: people, year: 2024, week: 7, team: "NYG" })], [past], digest),
    ).toEqual([people]);
  });

  it("keeps a past-season pattern that names only 2022 and 2024 and cites week 8", () => {
    const week8 = { year: 2026, week: 8 };
    const sentence = "In week 8, Webster Steele scored 2 points on TB in 2022 and 2024.";
    const y2024: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 8,
      points: 2,
      teamAbbreviation: "TB",
    };
    const y2022: CommentaryWeekViewRow = { ...y2024, year: 2022 };
    const current: CommentaryWeekViewRow = { ...y2024, year: 2026 };
    const ytd = "Through week 8, 2026 sits beside 2024.";
    expect(
      confirmCommentaryLines(
        [
          line({ sentence: ytd, year: 2026, week: 8, points: 2, team: "TB" }),
          line({ sentence, year: 2024, week: 8, points: 2, team: "TB" }),
        ],
        [current, y2022, y2024],
        week8,
      ),
    ).toEqual([ytd, sentence]);
  });

  it("keeps a multi-year scored pattern unchanged", () => {
    const sentence = "In week 8, Webster Steele scored 2 points on TB in 2022, 2023, and 2024.";
    const base: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 8,
      points: 2,
      teamAbbreviation: "TB",
    };
    expect(
      confirmCommentaryLines(
        [line({ sentence, year: 2024, week: 8, points: 2, team: "TB" })],
        [{ ...base, year: 2022 }, { ...base, year: 2023 }, base],
        digest,
      ),
    ).toEqual([sentence]);
  });

  describe("repeats among kept lines", () => {
    const jack: CommentaryWeekViewRow = {
      ...alice,
      personId: "person-jack",
      userDisplayName: "Jack",
      year: 2024,
      week: 3,
      teamAbbreviation: "WAS",
    };
    const jackEarlier: CommentaryWeekViewRow = {
      ...jack,
      year: 2022,
      week: 10,
    };
    const jackRows = [jack, jackEarlier];
    const jackSentences = [
      "Jack scored a 2-point win on WAS in 2024 week 3, and he also got 2 points on WAS in 2022 week 10.",
      "In 2022 week 10, Jack got 2 points on WAS, the same as in week 3 of 2024.",
      "Jack took WAS for 2 points in 2024, week 3, and again in 2022, week 10.",
    ];
    function jackLine(
      sentence: string,
      row: CommentaryWeekViewRow,
    ): CommentaryLine {
      return line({
        sentence,
        personId: row.personId,
        year: row.year,
        week: row.week,
        team: row.teamAbbreviation,
      });
    }

    it("keeps only the first of three rewordings of one fact in one batch", () => {
      const lines = [
        jackLine(jackSentences[0], jack),
        jackLine(jackSentences[1], jackEarlier),
        jackLine(jackSentences[2], jack),
      ];
      expect(confirmCommentaryLines(lines, jackRows, digest)).toEqual([
        jackSentences[0],
      ]);
    });

    it("does not count a dropped repeat toward the three-line cap", () => {
      const rows = [
        jack,
        jackEarlier,
        {
          ...jack,
          personId: "p-a",
          teamAbbreviation: "NE",
          year: 2023,
          week: 6,
        },
        {
          ...jack,
          personId: "p-b",
          teamAbbreviation: "DAL",
          year: 2021,
          week: 2,
        },
        {
          ...jack,
          personId: "p-c",
          teamAbbreviation: "PHI",
          year: 2021,
          week: 9,
        },
      ];
      const lines = [
        jackLine(jackSentences[0], jack),
        jackLine(jackSentences[1], jackEarlier),
        jackLine("Another day for Jack.", rows[2]),
        jackLine("Third day.", rows[3]),
        jackLine("Fourth day.", rows[4]),
      ];
      expect(confirmCommentaryLines(lines, rows, digest)).toEqual([
        jackSentences[0],
        "Another day for Jack.",
        "Third day.",
      ]);
    });

    it("keeps lines about the same person with no shared year-week pair", () => {
      const lines = [
        jackLine("Jack scored 2 points on WAS in 2024 week 3.", jack),
        jackLine(
          "Jack also scored 2 points on WAS in 2022 week 10.",
          jackEarlier,
        ),
      ];
      expect(confirmCommentaryLines(lines, jackRows, digest)).toHaveLength(2);
    });

    it("drops a restatement of a line kept earlier and counts that line toward the cap", () => {
      const earlier = jackLine(jackSentences[0], jack);
      const restated = jackLine(jackSentences[1], jackEarlier);
      expect(
        confirmCommentaryLineRecords([restated], jackRows, digest, [earlier]),
      ).toEqual([]);

      const rows = [
        jack,
        jackEarlier,
        {
          ...jack,
          personId: "p-a",
          teamAbbreviation: "NE",
          year: 2023,
          week: 6,
        },
        {
          ...jack,
          personId: "p-b",
          teamAbbreviation: "DAL",
          year: 2021,
          week: 2,
        },
        {
          ...jack,
          personId: "p-c",
          teamAbbreviation: "PHI",
          year: 2021,
          week: 9,
        },
      ];
      const distinct = [
        jackLine("Extra day.", jackEarlier),
        jackLine("Second day.", rows[2]),
        jackLine("Third day.", rows[3]),
        jackLine("Fourth day.", rows[4]),
      ];
      const kept = confirmCommentaryLineRecords(distinct, rows, digest, [
        earlier,
      ]);
      expect(kept.map((record) => record.sentence)).toEqual([
        "Second day.",
        "Third day.",
      ]);
      expect(kept[0].line).toBe(distinct[1]);
    });

    it("rewrites the team phrase in a kept sentence and returns the line it came from", () => {
      const original = jackLine(
        "Jack scored 2 points playing for WAS in 2024 and 2022.",
        jack,
      );
      const [record] = confirmCommentaryLineRecords(
        [original],
        jackRows,
        digest,
      );
      expect(record.sentence).toBe(
        "Jack scored 2 points with WAS in 2024 and 2022.",
      );
      expect(record.line).toBe(original);
    });
  });

  it("drops league history even when the sentence names a year", () => {
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024, week: 1 };
    expect(
      confirmCommentaryLines(
        [line({ sentence: "This is league history from 2024.", year: 2024, week: 1 })],
        [prior],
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

describe("confirmCommentaryLines count claims", () => {
  const rowFor = (
    personId: string,
    year: number,
    week: number,
    overrides: Partial<CommentaryWeekViewRow> = {},
  ): CommentaryWeekViewRow => ({
    ...alice,
    personId,
    userDisplayName: personId,
    year,
    week,
    ...overrides,
  });

  const paceRows: CommentaryWeekViewRow[] = [
    ...[1, 2, 3, 4].map((week) => rowFor(alice.personId, 2026, week)),
    rowFor("person-bob", 2026, 1),
    rowFor("person-bob", 2026, 3),
    rowFor("person-bob", 2026, 5),
    rowFor("person-bob", 2025, 1),
    rowFor("person-bob", 2025, 2),
    rowFor("person-bob", 2025, 4),
    rowFor("person-bob", 2025, 5),
  ];

  const paceSentence =
    "Through week 4, 2026 has six 2-point wins. 2025 had three in the same weeks.";

  function paceClaim(overrides: Partial<CountClaim> = {}): CountClaim {
    return {
      personId: null,
      outcome: "WIN",
      points: 2,
      team: null,
      weekFrom: 1,
      weekTo: 4,
      years: [
        { year: 2026, count: 6 },
        { year: 2025, count: 3 },
      ],
      ...overrides,
    };
  }

  it("stores a matching year-pace line unchanged", () => {
    expect(
      confirmCommentaryLines(
        [line({ sentence: paceSentence, count: paceClaim() })],
        paceRows,
        digest,
      ),
    ).toEqual([paceSentence]);
  });

  it("drops a line whose claimed count does not recount, and does not rewrite it", () => {
    const sentence =
      "Through week 4, 2026 has six 2-point wins. 2025 had four in the same weeks.";
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence,
            count: paceClaim({
              years: [
                { year: 2026, count: 6 },
                { year: 2025, count: 4 },
              ],
            }),
          }),
        ],
        paceRows,
        digest,
      ),
    ).toEqual([]);
  });

  it("drops a digest-year claim with an open or late range", () => {
    for (const weekTo of [null, 5]) {
      expect(
        confirmCommentaryLines(
          [line({ sentence: paceSentence, count: paceClaim({ weekTo }) })],
          paceRows,
          digest,
        ),
      ).toEqual([]);
    }
  });

  it("drops a line whose sentence states a different count than the claim", () => {
    const sentence =
      "Through week 4, 2026 has seven 2-point wins. 2025 had three in the same weeks.";
    expect(
      confirmCommentaryLines([line({ sentence, count: paceClaim() })], paceRows, digest),
    ).toEqual([]);
  });

  it("drops a line whose claimed year is missing from the sentence or the rows", () => {
    // Cites bob's 2025 week 4 cell and names only loaded years, so the cell match and the
    // sentence drops pass. The claim check is the only thing that can drop these lines.
    const cite = { personId: "person-bob", year: 2025, week: 4 };
    const control = "Through week 4, 2026 has six 2-point wins. 2025 had three in the same weeks.";
    expect(
      confirmCommentaryLines(
        [line({ ...cite, sentence: control, count: paceClaim() })],
        paceRows,
        digest,
      ),
    ).toEqual([control]);

    const noMentionOf2026 = "Through week 4, 2025 had three 2-point wins.";
    expect(
      confirmCommentaryLines(
        [line({ ...cite, sentence: noMentionOf2026, count: paceClaim() })],
        paceRows,
        digest,
      ),
    ).toEqual([]);

    // 2024 is in no row and the sentence cannot name it without the unread-year drop, so
    // the claim fails on the view and sentence guards together.
    expect(
      confirmCommentaryLines(
        [
          line({
            ...cite,
            sentence: noMentionOf2026,
            count: paceClaim({
              years: [
                { year: 2025, count: 3 },
                { year: 2024, count: 0 },
              ],
            }),
          }),
        ],
        paceRows,
        digest,
      ),
    ).toEqual([]);
  });

  it("stores a zero count for a loaded year said as none", () => {
    const bufRows = [
      ...paceRows.filter((row) => row.year === 2026),
      rowFor("person-bob", 2025, 1, { teamAbbreviation: "NE" }),
    ];
    const bufSentence = "Through week 4, 2026 has six 2-point wins on BUF. 2025 had none.";
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence: bufSentence,
            count: paceClaim({
              team: "BUF",
              years: [
                { year: 2026, count: 6 },
                { year: 2025, count: 0 },
              ],
            }),
          }),
        ],
        bufRows,
        digest,
      ),
    ).toEqual([bufSentence]);
  });

  it("drops empty and duplicate years", () => {
    expect(
      confirmCommentaryLines(
        [line({ sentence: paceSentence, count: paceClaim({ years: [] }) })],
        paceRows,
        digest,
      ),
    ).toEqual([]);
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence: paceSentence,
            count: paceClaim({
              years: [
                { year: 2026, count: 6 },
                { year: 2026, count: 6 },
              ],
            }),
          }),
        ],
        paceRows,
        digest,
      ),
    ).toEqual([]);
  });

  it("still requires the cited cell to match for a claim line", () => {
    expect(
      confirmCommentaryLines(
        [line({ sentence: paceSentence, points: 1, count: paceClaim() })],
        paceRows,
        digest,
      ),
    ).toEqual([]);
  });

  it("keeps today's result for count null, and treats an absent count the same", () => {
    const sentence = "Across 2024 and 2026, Kyle Wilson scored 2 points in week 4 on BUF.";
    const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
    const withoutCount = { ...line({ sentence, year: 2024 }) } as Partial<CommentaryLine>;
    delete withoutCount.count;
    const ytd = "Through week 4, 2026 sits beside 2024.";
    expect(
      confirmCommentaryLines(
        [line({ sentence: ytd }), line({ sentence, year: 2024, count: null })],
        [alice, prior],
        digest,
      ),
    ).toEqual([ytd, sentence]);
    expect(
      confirmCommentaryLines(
        [line({ sentence: ytd }), withoutCount as CommentaryLine],
        [alice, prior],
        digest,
      ),
    ).toEqual([ytd, sentence]);
  });
});

describe("year-to-date store gate", () => {
  const prior: CommentaryWeekViewRow = { ...alice, year: 2024 };
  const colin: CommentaryWeekViewRow = {
    ...alice,
    personId: "person-colin",
    userDisplayName: "Colin Heritage-Green",
    year: 2024,
    week: 8,
    teamAbbreviation: "CLE",
  };
  const ytd = "Through week 4, 2026 sits beside 2024.";
  const sameWeek = "Across 2024 and 2026, Alice scored 2 points in week 4 on BUF.";
  const colinWeek8 = "Alice's 2024 week 8 loss is on the book.";
  const colinRow: CommentaryWeekViewRow = {
    ...colin,
    personId: alice.personId,
    userDisplayName: "Alice",
    outcome: "LOSS",
    points: 0,
    teamAbbreviation: null,
  };

  it("does not keep a lower-priority line before a year-to-date line when digest-year rows exist", () => {
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence: colinWeek8,
            year: 2024,
            week: 8,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
        ],
        [alice, prior, colinRow],
        digest,
      ),
    ).toEqual([]);
  });

  it("drops a lower line proposed before year-to-date in the same batch and keeps year-to-date", () => {
    expect(
      confirmCommentaryLines(
        [
          line({
            sentence: colinWeek8,
            year: 2024,
            week: 8,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
          line({ sentence: ytd }),
        ],
        [alice, prior, colinRow],
        digest,
      ),
    ).toEqual([ytd]);
  });

  it("keeps year-to-date first, then a same-week earlier-year fact, and holds a different-week line until then", () => {
    expect(
      confirmCommentaryLines(
        [
          line({ sentence: ytd }),
          line({
            sentence: colinWeek8,
            year: 2024,
            week: 8,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
          line({ sentence: sameWeek, year: 2024 }),
        ],
        [alice, prior, colinRow],
        digest,
      ),
    ).toEqual([ytd, sameWeek]);
  });

  it("keeps a different-week line after year-to-date and a same-week earlier-year fact", () => {
    expect(
      confirmCommentaryLines(
        [
          line({ sentence: ytd }),
          line({ sentence: sameWeek, year: 2024 }),
          line({
            sentence: colinWeek8,
            year: 2024,
            week: 8,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
        ],
        [alice, prior, colinRow],
        digest,
      ),
    ).toEqual([ytd, sameWeek, colinWeek8]);
  });

  it("keeps a same-week line after a year-to-date alreadyKept and holds a different-week line until then", () => {
    const ytdLine = line({ sentence: ytd });
    const sameWeekLine = line({ sentence: sameWeek, year: 2024 });
    const differentWeekLine = line({
      sentence: colinWeek8,
      year: 2024,
      week: 8,
      outcome: "LOSS",
      points: 0,
      team: null,
    });
    expect(
      confirmCommentaryLineRecords(
        [differentWeekLine, sameWeekLine],
        [alice, prior, colinRow],
        digest,
        [ytdLine],
      ).map((record) => record.sentence),
    ).toEqual([sameWeek]);
    expect(
      confirmCommentaryLineRecords(
        [sameWeekLine, differentWeekLine],
        [alice, prior, colinRow],
        digest,
        [ytdLine],
      ).map((record) => record.sentence),
    ).toEqual([sameWeek, colinWeek8]);
  });

  it("keeps a year-to-date line written as weeks 1 through N or week 1 to N", () => {
    for (const sentence of [
      "Weeks 1 through 4, 2026 sits beside 2024.",
      "Week 1 to 4, 2026 sits beside 2024.",
    ]) {
      expect(
        confirmCommentaryLines([line({ sentence, year: 2024 })], [alice, prior], digest),
      ).toEqual([sentence]);
    }
  });

  it("keeps a different-week line after year-to-date when no earlier year has the digest week", () => {
    const week8Only: CommentaryWeekViewRow = {
      ...alice,
      year: 2024,
      week: 8,
      outcome: "LOSS",
      points: 0,
      teamAbbreviation: null,
    };
    expect(
      confirmCommentaryLines(
        [
          line({ sentence: ytd }),
          line({
            sentence: colinWeek8,
            year: 2024,
            week: 8,
            outcome: "LOSS",
            points: 0,
            team: null,
          }),
        ],
        [alice, week8Only],
        digest,
      ),
    ).toEqual([ytd, colinWeek8]);
  });

  it("does not run the year-to-date gate when the book has only earlier years", () => {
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
        ],
        [history],
        digest,
      ),
    ).toEqual([sentence]);
  });
});
