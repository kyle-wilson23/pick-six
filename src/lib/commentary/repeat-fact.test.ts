import { describe, expect, it } from "vitest";

import type { CommentaryLine, CountClaim } from "./line-schema";
import { repeatsFact } from "./repeat-fact";

const JACK_SENTENCES = [
  "Jack scored a 2-point win on WAS in 2024 week 3, and he also got 2 points on WAS in 2022 week 10.",
  "In 2022 week 10, Jack got 2 points on WAS, the same as in week 3 of 2024.",
  "Jack took WAS for 2 points in 2024, week 3, and again in 2022, week 10.",
];

function line(overrides: Partial<CommentaryLine> = {}): CommentaryLine {
  return {
    sentence: "Jack scored 2 points on WAS in 2024 week 3.",
    personId: "person-jack",
    year: 2024,
    week: 3,
    outcome: "WIN",
    points: 2,
    team: "WAS",
    count: null,
    ...overrides,
  };
}

function claim(overrides: Partial<CountClaim> = {}): CountClaim {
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

describe("repeatsFact", () => {
  it("treats the three reported Jack sentences as one fact whichever cell each anchors", () => {
    const cells = [
      { year: 2024, week: 3 },
      { year: 2022, week: 10 },
      { year: 2024, week: 3 },
    ];
    const lines = JACK_SENTENCES.map((sentence, at) => line({ sentence, ...cells[at] }));
    expect(repeatsFact(lines[0], lines[1])).toBe(true);
    expect(repeatsFact(lines[0], lines[2])).toBe(true);
    expect(repeatsFact(lines[1], lines[2])).toBe(true);
    expect(repeatsFact(lines[2], lines[0])).toBe(true);
  });

  it("repeats when two lines cite the same cell in different words", () => {
    expect(
      repeatsFact(
        line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
        line({ sentence: "Jack took WAS for the win that week." }),
      ),
    ).toBe(true);
  });

  it("keeps two team-less lines by different people that share a pair, points, and outcome", () => {
    expect(
      repeatsFact(
        line({
          personId: "person-bob",
          team: null,
          points: 0,
          outcome: "LOSS",
          sentence: "Bob missed in 2024 week 3.",
        }),
        line({
          personId: "person-cara",
          team: null,
          points: 0,
          outcome: "LOSS",
          sentence: "Cara missed in 2024 week 3.",
        }),
      ),
    ).toBe(false);
  });

  it("repeats the same score by another person in the same year and week", () => {
    expect(
      repeatsFact(
        line({
          personId: "person-jack",
          sentence: "Jack scored 2 points on WAS.",
        }),
        line({
          personId: "person-gordo",
          sentence: "Gordo also scored 2 points on WAS.",
        }),
      ),
    ).toBe(true);
  });

  it("repeats a sentence that matches once case and whitespace are normalized", () => {
    const other = line({
      personId: "person-gordo",
      year: 2022,
      week: 10,
      team: "NE",
      points: 1,
    });
    expect(
      repeatsFact(line({ sentence: "Jack  had a   quiet year." }), {
        ...other,
        sentence: "jack had a quiet\nyear.",
      }),
    ).toBe(true);
  });

  it("keeps two lines about the same person when they share no year-week pair", () => {
    expect(
      repeatsFact(
        line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
        line({
          sentence: "Jack scored 2 points on WAS in 2022 week 10.",
          year: 2022,
          week: 10,
        }),
      ),
    ).toBe(false);
  });

  it("keeps lines that share a year-week pair but differ in person and score", () => {
    expect(
      repeatsFact(
        line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
        line({
          sentence: "Gordo lost in 2024 week 3 with NE.",
          personId: "person-gordo",
          outcome: "LOSS",
          points: 0,
          team: "NE",
        }),
      ),
    ).toBe(false);
  });

  it("keeps lines by different people that share a pair and team but not points", () => {
    expect(
      repeatsFact(
        line({ sentence: "Jack scored 2 points on WAS." }),
        line({
          sentence: "Gordo scored 1 point on WAS.",
          personId: "person-gordo",
          points: 1,
        }),
      ),
    ).toBe(false);
  });

  it("reads each written form of a year-week pair", () => {
    const anchor = line({ year: 2026, week: 1, sentence: "Jack was busy." });
    const forms = [
      "Gordo had a day in 2024 week 3.",
      "Gordo had a day in 2024, week 3.",
      "Gordo had a day in week 3 of 2024.",
      "Gordo had a day in week 3 in 2024.",
    ];
    for (const sentence of forms) {
      const other = line({
        sentence,
        personId: "person-jack",
        year: 2026,
        week: 1,
        team: "NE",
        points: 1,
      });
      const elsewhere = line({
        sentence: "Jack was elsewhere in 2024 week 3.",
        personId: "person-jack",
        year: 2025,
        week: 9,
      });
      expect(repeatsFact(elsewhere, other)).toBe(true);
    }
    expect(
      repeatsFact(anchor, line({ year: 2025, week: 9, sentence: "Jack was elsewhere." })),
    ).toBe(false);
  });

  it("does not read week 10, 2024 as a pair when 2024 starts its own year-week pair", () => {
    const left = line({
      sentence: "Jack had 2 points in 2022 week 10, 2024 week 3 was the other.",
      year: 2025,
      week: 5,
    });
    const right = line({
      sentence: "Jack had a day in 2024 week 10.",
      year: 2025,
      week: 6,
    });
    expect(repeatsFact(left, right)).toBe(false);
  });

  describe("count lines", () => {
    it("repeats two count lines with the same filter and the same years", () => {
      expect(
        repeatsFact(
          line({
            sentence: "Through week 4, 2026 has six 2-point wins. 2025 had three.",
            count: claim(),
          }),
          line({
            sentence: "2026 has six 2-point wins through week 4, against three in 2025.",
            count: claim(),
            year: 2025,
            week: 2,
            personId: "person-gordo",
          }),
        ),
      ).toBe(true);
    });

    it("keeps two count lines with different filters", () => {
      expect(
        repeatsFact(
          line({
            sentence: "Through week 4, 2026 has six 2-point wins. 2025 had three.",
            count: claim(),
          }),
          line({
            sentence: "Through week 4, 2026 has six WAS wins. 2025 had three.",
            count: claim({ team: "WAS" }),
          }),
        ),
      ).toBe(false);
    });

    it("keeps two count lines with the same filter and different years", () => {
      expect(
        repeatsFact(
          line({
            sentence: "2026 has six 2-point wins. 2025 had three.",
            count: claim(),
          }),
          line({
            sentence: "2026 has six 2-point wins. 2024 had four.",
            count: claim({
              years: [
                { year: 2026, count: 6 },
                { year: 2024, count: 4 },
              ],
            }),
          }),
        ),
      ).toBe(false);
    });

    it("keeps a count line and a lone line whose cell is the count line's anchor", () => {
      expect(
        repeatsFact(
          line({
            sentence: "2026 has six 2-point wins. 2025 had three.",
            count: claim(),
          }),
          line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
        ),
      ).toBe(false);
    });

    it("does not read week N, YEAR as a pair", () => {
      expect(
        repeatsFact(
          line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
          line({
            sentence: "Through week 3, 2024 has six 2-point wins. 2023 had three.",
            year: 2025,
            week: 9,
            count: claim({
              years: [
                { year: 2024, count: 6 },
                { year: 2023, count: 3 },
              ],
            }),
          }),
        ),
      ).toBe(false);
    });

    it("keeps two count lines with no named years", () => {
      expect(
        repeatsFact(
          line({ sentence: "First.", count: claim({ years: [] }) }),
          line({ sentence: "Second.", count: claim({ years: [] }) }),
        ),
      ).toBe(false);
    });

    it("repeats a count line and a lone line when the sentence cites the lone cell for the same person", () => {
      expect(
        repeatsFact(
          line({
            sentence: "Jack's 2 points on WAS in 2024 week 3 was one of two 2-point wins.",
            year: 2026,
            week: 1,
            count: claim(),
          }),
          line({ sentence: "Jack scored 2 points on WAS in 2024 week 3." }),
        ),
      ).toBe(true);
    });

    it("repeats the reported sentences even when each carries a different count claim", () => {
      const three = claim({
        outcome: "WIN",
        points: 2,
        years: [{ year: 2024, count: 3 }],
      });
      const many = claim({
        outcome: "WIN",
        points: 2,
        years: [
          { year: 2022, count: 4 },
          { year: 2024, count: 3 },
        ],
      });
      const first = line({
        sentence: JACK_SENTENCES[0],
        count: three,
      });
      const second = line({
        sentence: JACK_SENTENCES[1],
        year: 2022,
        week: 10,
        count: many,
      });
      const third = line({ sentence: JACK_SENTENCES[2], count: null });
      expect(repeatsFact(first, second)).toBe(true);
      expect(repeatsFact(first, third)).toBe(true);
      expect(repeatsFact(second, third)).toBe(true);
    });
  });
});
