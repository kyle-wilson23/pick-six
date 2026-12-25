// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import LeagueHistoryPage from "./page";

const auth = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());
const getLeagueAccess = vi.hoisted(() => vi.fn());
const getPersonalPickHistory = vi.hoisted(() => vi.fn());
const getPersonalBookPickHistory = vi.hoisted(() => vi.fn());
const seasonFindFirst = vi.hoisted(() => vi.fn());
const participationFindMany = vi.hoisted(() => vi.fn());
const bookRowFindMany = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth", () => ({ auth }));
vi.mock("@/lib/league/get-league-access", async () => {
  const mod = await vi.importActual<typeof import("@/lib/league/get-league-access")>(
    "@/lib/league/get-league-access",
  );
  return { ...mod, getLeagueAccess };
});
vi.mock("@/lib/scoring/get-personal-pick-history", () => ({ getPersonalPickHistory }));
vi.mock("@/lib/scoring/get-personal-book-pick-history", () => ({
  getPersonalBookPickHistory,
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    season: { findFirst: seasonFindFirst },
    seasonParticipation: { findMany: participationFindMany },
    bookRow: { findMany: bookRowFindMany },
  },
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push }),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");
const LEAGUE_ID = "lg-1";

type StyleHit = { media: string; text: string };

function classInCss(cssText: string, cls: string): boolean {
  return new RegExp(`\\.${cls}(?![\\w-])`).test(cssText);
}

function nestedRules(rule: CSSRule): CSSRuleList | null {
  if (!("cssRules" in rule)) return null;
  const group = rule as CSSRule & { cssRules?: CSSRuleList };
  return group.cssRules ?? null;
}

function styleHitsFor(element: Element): StyleHit[] {
  const classes = Array.from(element.classList);
  const hits: StyleHit[] = [];

  const visit = (rule: CSSRule, media: string) => {
    if (rule instanceof CSSMediaRule) {
      const next = `${media} ${rule.conditionText}`.trim();
      for (const inner of Array.from(rule.cssRules)) visit(inner, next);
      return;
    }
    if (rule instanceof CSSStyleRule) {
      if (classes.some((cls) => classInCss(rule.cssText, cls))) {
        hits.push({ media, text: rule.cssText });
      }
      return;
    }
    const children = nestedRules(rule);
    if (children) {
      for (const inner of Array.from(children)) visit(inner, media);
    }
  };

  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) visit(rule, "");
  }

  return hits;
}

const belowMd = /min-width:\s*0px/i;
const mdUp = /min-width:\s*768px/i;

function hasRule(hits: StyleHit[], declaration: RegExp, media?: RegExp): boolean {
  return hits.some((hit) => {
    if (!declaration.test(hit.text)) return false;
    if (!media) return !mdUp.test(hit.media);
    return media.test(hit.media);
  });
}

const currentHistory = {
  entries: [
    {
      nflWeekNumber: 1,
      teamAbbreviation: "KC",
      teamName: "Kansas City Chiefs",
      antiJailedBonus: false,
      outcome: "WIN" as const,
      pointsEarned: 1,
    },
  ],
  totalPoints: 1,
  wins: 1,
  losses: 0,
  ties: 0,
};

const bookHistory = {
  entries: [
    {
      nflWeekNumber: 2,
      teamAbbreviation: "BUF",
      teamName: "Buffalo Bills",
      antiJailedBonus: false,
      outcome: "WIN" as const,
      pointsEarned: 1,
    },
  ],
  totalPoints: 1,
  wins: 1,
  losses: 0,
  ties: 0,
};

function leagueAccess(extras?: {
  membership?: null;
  isSuperuser?: boolean;
  hasCurrentSeasonParticipation?: boolean;
}) {
  const membership =
    extras?.membership === null
      ? null
      : {
          id: "mem-1",
          role: "MEMBER" as const,
          userId: "user-1",
          leagueId: LEAGUE_ID,
        };
  return {
    membership,
    league: {
      id: LEAGUE_ID,
      name: "Sunday League",
      isTestLeague: false,
      commentaryEnabled: false,
      commentaryDebug: false,
      commentaryWeeklyCeilingUsd: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    isSuperuser: extras?.isSuperuser ?? false,
    isAdmin: extras?.isSuperuser ?? false,
    isParticipant: membership != null && extras?.isSuperuser !== true,
    hasCurrentSeasonParticipation:
      extras?.hasCurrentSeasonParticipation ??
      ((membership != null && extras?.isSuperuser !== true) || extras?.isSuperuser === true),
  };
}

function setup(args?: {
  membership?: null;
  isSuperuser?: boolean;
  hasCurrentSeasonParticipation?: boolean;
  participationYears?: number[];
  bookYears?: number[];
  seasonYears?: number[];
}) {
  auth.mockResolvedValue({ user: { id: "user-1" } });
  getLeagueAccess.mockResolvedValue(
    leagueAccess({
      membership: args?.membership,
      isSuperuser: args?.isSuperuser,
      hasCurrentSeasonParticipation: args?.hasCurrentSeasonParticipation,
    }),
  );
  const seasonYears = args?.seasonYears ?? [2024, 2026];
  seasonFindFirst.mockImplementation(
    async (query: {
      where?: { leagueId?: string; nflSeasonYear?: number };
      orderBy?: { nflSeasonYear?: "desc" };
    }) => {
      if (query.orderBy?.nflSeasonYear === "desc") {
        const latest = [...seasonYears].sort((a, b) => b - a)[0];
        return latest == null ? null : { nflSeasonYear: latest };
      }
      const year = query.where?.nflSeasonYear;
      return year != null && seasonYears.includes(year) ? { id: `season-${year}` } : null;
    },
  );
  participationFindMany.mockResolvedValue(
    (args?.participationYears ?? [2026, 2024]).map((nflSeasonYear) => ({ nflSeasonYear })),
  );
  bookRowFindMany.mockResolvedValue(
    (args?.bookYears ?? [2023]).map((nflSeasonYear) => ({ nflSeasonYear })),
  );
  getPersonalPickHistory.mockResolvedValue(currentHistory);
  getPersonalBookPickHistory.mockResolvedValue(bookHistory);
}

async function renderHistory(seasonYear?: string) {
  const page = await LeagueHistoryPage({
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
    searchParams: Promise.resolve(seasonYear == null ? {} : { seasonYear }),
  });
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe("LeagueHistoryPage", () => {
  beforeEach(() => {
    setup();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the current season year when seasonYear is missing", async () => {
    await renderHistory();

    expect(screen.getByRole("heading", { level: 1, name: "My Picks" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      membershipId: "mem-1",
    });
    expect(getPersonalBookPickHistory).not.toHaveBeenCalled();
    expect(screen.getByText("KC")).toBeTruthy();
  });

  it("wraps the Season control under the title below md and keeps it end-aligned", async () => {
    await renderHistory();

    const heading = screen.getByRole("heading", { level: 1, name: "My Picks" });
    const titleRow = heading.parentElement;
    expect(titleRow).toBeTruthy();
    const titleHits = styleHitsFor(titleRow!);
    expect(hasRule(titleHits, /flex-direction:\s*column/i, belowMd)).toBe(true);
    expect(hasRule(titleHits, /flex-direction:\s*row/i, mdUp)).toBe(true);

    const select = screen.getByRole("combobox", { name: "Season" });
    const controlStack = select.closest(".MuiStack-root");
    expect(controlStack).toBeTruthy();
    expect(hasRule(styleHitsFor(controlStack!), /align-items:\s*flex-end/i)).toBe(true);
  });

  it("loads this user's picks for an earlier participation year", async () => {
    getPersonalPickHistory.mockResolvedValue({
      ...currentHistory,
      entries: [
        {
          ...currentHistory.entries[0],
          teamAbbreviation: "SF",
          teamName: "San Francisco 49ers",
        },
      ],
    });

    await renderHistory("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      membershipId: "mem-1",
    });
    expect(getPersonalBookPickHistory).not.toHaveBeenCalled();
    expect(screen.getByText("SF")).toBeTruthy();
  });

  it("loads this user's book rows for a year with no Season row", async () => {
    await renderHistory("2023");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2023");
    expect(getPersonalBookPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2023,
      membershipId: "mem-1",
    });
    expect(getPersonalPickHistory).not.toHaveBeenCalled();
    expect(screen.getByText("BUF")).toBeTruthy();
  });

  it("falls back to the current year when seasonYear is unlisted", async () => {
    await renderHistory("2025");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      membershipId: "mem-1",
    });
  });

  it("keeps an empty year in the control and uses the existing empty copy", async () => {
    getPersonalPickHistory.mockResolvedValue({
      entries: [],
      totalPoints: 0,
      wins: 0,
      losses: 0,
      ties: 0,
    });

    await renderHistory("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(
      screen.getByText("Your pick history will appear here after your first submission"),
    ).toBeTruthy();
  });

  it("lists only the current year for a superuser with no membership", async () => {
    setup({ membership: null, isSuperuser: true, participationYears: [], bookYears: [] });

    await renderHistory();

    const select = screen.getByRole("combobox", { name: "Season" });
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2024" })).toBeNull();
    expect(participationFindMany).not.toHaveBeenCalled();
    expect(getPersonalPickHistory).not.toHaveBeenCalled();
    expect(getPersonalBookPickHistory).not.toHaveBeenCalled();
    expect(
      screen.getByText("Your pick history will appear here after your first submission"),
    ).toBeTruthy();
  });

  it("lists participation and book years and omits a year the member was not in", async () => {
    await renderHistory();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2023" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2025" })).toBeNull();
  });

  it("navigates History when a year is chosen", async () => {
    await renderHistory();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    fireEvent.click(screen.getByRole("option", { name: "2024" }));

    expect(push).toHaveBeenCalledWith("/leagues/lg-1/history?seasonYear=2024");
  });

  it("does not read weekly commentary", async () => {
    await renderHistory();

    expect(screen.queryByText(/commentary/i)).toBeNull();
    expect(getPersonalPickHistory).toHaveBeenCalled();
  });

  it("404s when league access is missing", async () => {
    getLeagueAccess.mockResolvedValue(null);

    await expect(renderHistory()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("uses the league's greatest Season year when it is not the clock year", async () => {
    setup({ seasonYears: [2023, 2025], participationYears: [2025], bookYears: [] });

    await renderHistory();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2025");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2025,
      membershipId: "mem-1",
    });
  });

  it("404s when the league has no Season row", async () => {
    setup({ seasonYears: [] });

    await expect(renderHistory()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("loads personal history for a returning member and omits the new season", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderHistory();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      membershipId: "mem-1",
    });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).queryByRole("option", { name: "2026" })).toBeNull();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
  });

  it("shows a returning member their own picks for a listed year they chose", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderHistory("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      membershipId: "mem-1",
    });
  });

  it("404s a past-only member when the review year list is empty", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [],
      bookYears: [],
    });

    await expect(renderHistory()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("falls a returning member back from the new season year", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [],
    });

    await renderHistory("2026");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getPersonalPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      membershipId: "mem-1",
    });
  });
});
