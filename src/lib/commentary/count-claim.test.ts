import { describe, expect, it } from "vitest";

import { confirmCountClaim } from "./count-claim";
import type { CountClaim } from "./line-schema";
import type { CommentaryWeekViewRow } from "./week-view";

const digest = { year: 2026, week: 4 };

function row(
  personId: string,
  year: number,
  week: number,
  outcome: CommentaryWeekViewRow["outcome"],
  points: number,
  teamAbbreviation: string | null,
): CommentaryWeekViewRow {
  return { personId, userDisplayName: personId, year, week, outcome, points, teamAbbreviation };
}

function claim(overrides: Partial<CountClaim> = {}): CountClaim {
  return {
    personId: null,
    outcome: "WIN",
    points: 2,
    team: null,
    weekFrom: null,
    weekTo: null,
    years: [],
    ...overrides,
  };
}

/** 2022: one NE win for 2 in week 6. 2023: none. */
const sameWeekRows = [
  row("a", 2022, 6, "WIN", 2, "NE"),
  row("b", 2022, 6, "WIN", 1, "NE"),
  row("c", 2022, 6, "LOSS", 0, "NE"),
  row("a", 2023, 6, "WIN", 1, "NE"),
  row("b", 2023, 6, "WIN", 2, "DAL"),
];

/** 2026 weeks 1-4: six 2-point wins, plus a week-5 win and a 1-point win that must not count. */
const paceRows = [
  ...[1, 2, 3, 4].flatMap((week) => [row("a", 2026, week, "WIN", 2, "BUF")]),
  row("b", 2026, 1, "WIN", 2, "NE"),
  row("b", 2026, 3, "WIN", 2, "NE"),
  row("c", 2026, 2, "WIN", 1, "NE"),
  row("a", 2026, 5, "WIN", 2, "BUF"),
  row("a", 2025, 1, "WIN", 2, "BUF"),
  row("b", 2025, 2, "WIN", 2, "BUF"),
  row("c", 2025, 4, "WIN", 2, "BUF"),
  row("c", 2025, 5, "WIN", 2, "BUF"),
];

describe("confirmCountClaim", () => {
  it("confirms a same-week count across years", () => {
    expect(
      confirmCountClaim(
        claim({
          team: "NE",
          weekFrom: 6,
          weekTo: 6,
          years: [
            { year: 2022, count: 1 },
            { year: 2023, count: 0 },
          ],
        }),
        "NE had one 2-point win in week 6 of 2022 and none in 2023.",
        sameWeekRows,
        digest,
      ),
    ).toBe(true);
  });

  it("confirms a year-to-date pace through the digest week", () => {
    expect(
      confirmCountClaim(
        claim({
          weekFrom: 1,
          weekTo: 4,
          years: [
            { year: 2026, count: 6 },
            { year: 2025, count: 3 },
          ],
        }),
        "Through week 4, 2026 has six 2-point wins. 2025 had three in the same weeks.",
        paceRows,
        digest,
      ),
    ).toBe(true);
  });

  it("drops a wrong count", () => {
    expect(
      confirmCountClaim(
        claim({
          weekFrom: 1,
          weekTo: 4,
          years: [
            { year: 2026, count: 6 },
            { year: 2025, count: 4 },
          ],
        }),
        "Through week 4, 2026 has 6 2-point wins. 2025 had 4 in the same weeks.",
        paceRows,
        digest,
      ),
    ).toBe(false);
  });

  it("drops a digest-year claim with weekTo null or after the digest week", () => {
    for (const weekTo of [null, 5]) {
      expect(
        confirmCountClaim(
          claim({ weekFrom: 1, weekTo, years: [{ year: 2026, count: 6 }] }),
          "2026 has six 2-point wins.",
          paceRows,
          digest,
        ),
      ).toBe(false);
    }
  });

  it("counts the digest year only through the digest week when weekTo equals it", () => {
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2026, count: 6 }] }),
        "2026 has six 2-point wins through week 4.",
        paceRows,
        digest,
      ),
    ).toBe(true);
  });

  it("drops a claim whose count is not in the sentence", () => {
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2025, count: 3 }] }),
        "2025 had 7 two-point wins in weeks 1 to 4.",
        paceRows,
        digest,
      ),
    ).toBe(false);
  });

  it("does not read a count out of a longer number", () => {
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2025, count: 3 }] }),
        "2025 had 13 two-point wins in weeks 1 to 4.",
        paceRows,
        digest,
      ),
    ).toBe(false);
  });

  it("drops a claim whose year is not in the sentence", () => {
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2025, count: 3 }] }),
        "There were three 2-point wins in weeks 1 to 4.",
        paceRows,
        digest,
      ),
    ).toBe(false);
  });

  it("drops a claim whose year is not in the rows", () => {
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2019, count: 0 }] }),
        "2019 had no 2-point wins in weeks 1 to 4.",
        paceRows,
        digest,
      ),
    ).toBe(false);
  });

  it("drops a digest year whose only rows are after the digest week", () => {
    const rows = [row("a", 2026, 6, "WIN", 2, "NE"), row("a", 2025, 1, "WIN", 2, "NE")];
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: [{ year: 2026, count: 0 }] }),
        "2026 has no 2-point wins through week 4.",
        rows,
        digest,
      ),
    ).toBe(false);
  });

  it("leaves out a digest-year row after the digest week beside a year on the view", () => {
    const rows = [
      row("a", 2026, 1, "WIN", 2, "NE"),
      row("a", 2026, 6, "WIN", 2, "NE"),
      row("a", 2025, 1, "WIN", 2, "NE"),
    ];
    const years = (digestCount: number) => [
      { year: 2026, count: digestCount },
      { year: 2025, count: 1 },
    ];
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: years(1) }),
        "2026 has one 2-point win through week 4. 2025 had one.",
        rows,
        digest,
      ),
    ).toBe(true);
    expect(
      confirmCountClaim(
        claim({ weekFrom: 1, weekTo: 4, years: years(2) }),
        "2026 has two 2-point wins through week 4. 2025 had one.",
        rows,
        digest,
      ),
    ).toBe(false);
  });

  describe("sentence count tokens", () => {
    const rows = [
      ...[1, 2, 3, 4, 5, 6].map((week) => row("a", 2025, week, "WIN", 2, "NE")),
      row("a", 2024, 1, "WIN", 2, "NE"),
      row("a", 2024, 2, "WIN", 2, "NE"),
      row("a", 2024, 3, "WIN", 2, "NE"),
    ];
    const twoYears = (c2025: number, c2024: number) =>
      claim({
        weekFrom: 1,
        weekTo: 6,
        years: [
          { year: 2025, count: c2025 },
          { year: 2024, count: c2024 },
        ],
      });

    it("accepts counts in year order and rejects swapped per-year counts", () => {
      expect(
        confirmCountClaim(
          twoYears(6, 3),
          "2025 had six 2-point wins. 2024 had three.",
          rows,
          digest,
        ),
      ).toBe(true);
      expect(
        confirmCountClaim(
          twoYears(6, 3),
          "2025 had three 2-point wins. 2024 had six.",
          rows,
          digest,
        ),
      ).toBe(false);
    });

    it("orders by where each year first appears, not by claim order", () => {
      expect(
        confirmCountClaim(
          twoYears(6, 3),
          "2024 had three 2-point wins and 2025 had six.",
          rows,
          digest,
        ),
      ).toBe(true);
    });

    it("does not take the claimed count from a week number", () => {
      expect(
        confirmCountClaim(
          claim({ weekFrom: 1, weekTo: 6, years: [{ year: 2025, count: 6 }] }),
          "2025 had seven 2-point wins through week 6.",
          rows,
          digest,
        ),
      ).toBe(false);
      expect(
        confirmCountClaim(
          claim({ weekFrom: 1, weekTo: 6, years: [{ year: 2025, count: 6 }] }),
          "2025 had six 2-point wins in weeks 1 to 6.",
          rows,
          digest,
        ),
      ).toBe(true);
    });

    it("does not take a claimed 2 from the 2 in 2-point", () => {
      const pair = [row("a", 2025, 1, "WIN", 2, "NE"), row("a", 2025, 2, "WIN", 2, "NE")];
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 2 }] }),
          "2025 had a 2-point win.",
          pair,
          digest,
        ),
      ).toBe(false);
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 2 }] }),
          "2025 had two 2-point wins.",
          pair,
          digest,
        ),
      ).toBe(true);
    });

    it("reads twenty-one as 21, so it does not satisfy 20", () => {
      const twenty = Array.from({ length: 20 }, (_, i) => row("a", 2025, i + 1, "WIN", 2, "NE"));
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 20 }] }),
          "2025 had twenty-one 2-point wins.",
          twenty,
          digest,
        ),
      ).toBe(false);
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 20 }] }),
          "2025 had twenty 2-point wins.",
          twenty,
          digest,
        ),
      ).toBe(true);
      const twentyOne = [...twenty, row("a", 2025, 21, "WIN", 2, "NE")];
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 21 }] }),
          "2025 had twenty-one 2-point wins.",
          twentyOne,
          digest,
        ),
      ).toBe(true);
    });

    it("does not read No. 1 as a zero", () => {
      const noWins = [row("a", 2025, 1, "LOSS", 0, "NE")];
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 0 }] }),
          "No. 1 in 2025 is a 2-point win drought.",
          noWins,
          digest,
        ),
      ).toBe(false);
      expect(
        confirmCountClaim(
          claim({ years: [{ year: 2025, count: 0 }] }),
          "2025 had none.",
          noWins,
          digest,
        ),
      ).toBe(true);
    });
  });

  describe("filter guards", () => {
    const rows = [row("a", 2025, 1, "WIN", 2, "NE"), row("a", 2024, 1, "WIN", 2, "NE")];
    const sentence = "2025 had no 2-point wins. 2024 had none.";
    const years = [
      { year: 2025, count: 0 },
      { year: 2024, count: 0 },
    ];

    it("drops a personId or team that is in no loaded row", () => {
      expect(
        confirmCountClaim(claim({ personId: "ghost", years }), sentence, rows, digest),
      ).toBe(false);
      expect(confirmCountClaim(claim({ team: "ZZZ", years }), sentence, rows, digest)).toBe(false);
    });

    it("drops a weekFrom or weekTo below 1, or weekFrom after weekTo", () => {
      expect(confirmCountClaim(claim({ weekFrom: 0, years }), sentence, rows, digest)).toBe(false);
      expect(confirmCountClaim(claim({ weekTo: 0, years }), sentence, rows, digest)).toBe(false);
      expect(
        confirmCountClaim(claim({ weekFrom: 5, weekTo: 3, years }), sentence, rows, digest),
      ).toBe(false);
    });

    it("still confirms a real zero from a filter that matches nothing in those years", () => {
      expect(
        confirmCountClaim(claim({ points: 1, years }), sentence, rows, digest),
      ).toBe(true);
    });
  });

  it("accepts a zero count for a loaded year said as no, none, 0, or zero", () => {
    for (const sentence of [
      "2023 had no 2-point wins on NE in week 6.",
      "2023 had none on NE in week 6.",
      "2023 had 0 2-point wins on NE in week 6.",
      "2023 had zero 2-point wins on NE in week 6.",
    ]) {
      expect(
        confirmCountClaim(
          claim({ team: "NE", weekFrom: 6, weekTo: 6, years: [{ year: 2023, count: 0 }] }),
          sentence,
          sameWeekRows,
          digest,
        ),
      ).toBe(true);
    }
  });

  it("drops a zero claim whose sentence does not say zero", () => {
    expect(
      confirmCountClaim(
        claim({ team: "NE", weekFrom: 6, weekTo: 6, years: [{ year: 2023, count: 0 }] }),
        "2023 had a quiet week 6 on NE.",
        sameWeekRows,
        digest,
      ),
    ).toBe(false);
  });

  it("drops empty and duplicate years", () => {
    expect(confirmCountClaim(claim({ years: [] }), "2022 had one.", sameWeekRows, digest)).toBe(
      false,
    );
    expect(
      confirmCountClaim(
        claim({
          team: "NE",
          weekFrom: 6,
          weekTo: 6,
          years: [
            { year: 2022, count: 1 },
            { year: 2022, count: 1 },
          ],
        }),
        "2022 had one 2-point win on NE in week 6.",
        sameWeekRows,
        digest,
      ),
    ).toBe(false);
  });

  it("applies person, outcome, points, team, and week filters, and null does not restrict", () => {
    const rows = [
      row("a", 2022, 1, "WIN", 2, "NE"),
      row("a", 2022, 2, "LOSS", 0, "NE"),
      row("a", 2022, 3, "WIN", 1, "DAL"),
      row("b", 2022, 3, "WIN", 2, "DAL"),
    ];
    const run = (overrides: Partial<CountClaim>, count: number, sentence: string) =>
      confirmCountClaim(
        claim({ outcome: null, points: null, years: [{ year: 2022, count }], ...overrides }),
        sentence,
        rows,
        digest,
      );
    expect(run({}, 4, "2022 had 4 results.")).toBe(true);
    expect(run({ personId: "a" }, 3, "2022 had 3 results for a.")).toBe(true);
    expect(run({ outcome: "LOSS" }, 1, "2022 had 1 loss.")).toBe(true);
    expect(run({ points: 2 }, 2, "2022 had 2 results worth 2.")).toBe(true);
    expect(run({ team: "DAL" }, 2, "2022 had 2 results on DAL.")).toBe(true);
    expect(run({ weekFrom: 2, weekTo: 3 }, 3, "2022 had 3 results in weeks 2 to 3.")).toBe(true);
    expect(run({ weekFrom: 3 }, 2, "2022 had 2 results from week 3.")).toBe(true);
    expect(run({ weekTo: 1 }, 1, "2022 had 1 result through week 1.")).toBe(true);
    expect(run({ team: "DAL" }, 3, "2022 had 3 results on DAL.")).toBe(false);
  });

  it("accepts a number word through twenty and rejects a negative count", () => {
    const rows = [row("a", 2022, 1, "WIN", 2, "NE")];
    expect(
      confirmCountClaim(
        claim({ years: [{ year: 2022, count: 1 }] }),
        "2022 had one 2-point win.",
        rows,
        digest,
      ),
    ).toBe(true);
    expect(
      confirmCountClaim(
        claim({ years: [{ year: 2022, count: -1 }] }),
        "2022 had -1 2-point wins.",
        rows,
        digest,
      ),
    ).toBe(false);
  });
});
