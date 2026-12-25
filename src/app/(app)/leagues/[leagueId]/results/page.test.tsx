// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { LeagueMembershipRole } from "@prisma/client";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import LeagueResultsPage from "./page";

const auth = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());
const getLeagueAccess = vi.hoisted(() => vi.fn());
const getLeaguePeerPickHistory = vi.hoisted(() => vi.fn());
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
vi.mock("@/lib/scoring/get-league-peer-pick-history", () => ({ getLeaguePeerPickHistory }));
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
const EMPTY_COPY = "League results will appear here after the first week is complete";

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

function peerHistory(teamAbbreviation: string, teamName: string, displayName = "Alex Rivera") {
  return {
    weeks: [
      {
        weekNumber: 1,
        isRevealed: true,
        entries: [
          {
            membershipId: "mem-1",
            displayName,
            imageUrl: null,
            hasPick: true,
            teamAbbreviation,
            teamName,
            antiJailedBonus: false,
            outcome: "WIN" as const,
            pointsEarned: 1,
          },
        ],
      },
    ],
  };
}

const currentHistory = peerHistory("KC", "Kansas City Chiefs");
const earlierHistory = peerHistory("SF", "San Francisco 49ers", "Earlier Year");
const testLeagueHistory = peerHistory("BUF", "Buffalo Bills", "Sim Player");

function leagueAccess(extras?: {
  membership?: null;
  isSuperuser?: boolean;
  isTestLeague?: boolean;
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
  const isSuperuser = extras?.isSuperuser ?? false;
  return {
    membership,
    league: {
      id: LEAGUE_ID,
      name: "Sunday League",
      isTestLeague: extras?.isTestLeague ?? false,
      commentaryEnabled: false,
      commentaryDebug: false,
      commentaryWeeklyCeilingUsd: 0,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
    isSuperuser,
    isAdmin: isSuperuser,
    isParticipant: membership != null && !isSuperuser,
    hasCurrentSeasonParticipation:
      extras?.hasCurrentSeasonParticipation ??
      ((membership != null && !isSuperuser) || isSuperuser),
  };
}

function setup(args?: {
  membership?: null;
  isSuperuser?: boolean;
  isTestLeague?: boolean;
  hasCurrentSeasonParticipation?: boolean;
  participationYears?: number[];
  bookYears?: number[];
  seasonYears?: number[];
  emptyYears?: number[];
}) {
  auth.mockResolvedValue({ user: { id: "user-1" } });
  getLeagueAccess.mockResolvedValue(
    leagueAccess({
      membership: args?.membership,
      isSuperuser: args?.isSuperuser,
      isTestLeague: args?.isTestLeague,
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
  const emptyYears = new Set(args?.emptyYears ?? []);
  const currentSeasonYear = [...seasonYears].sort((a, b) => b - a)[0];
  getLeaguePeerPickHistory.mockImplementation(
    async (_prisma: unknown, opts: { nflSeasonYear: number }) => {
      if (emptyYears.has(opts.nflSeasonYear) || !seasonYears.includes(opts.nflSeasonYear)) {
        return { weeks: [] };
      }
      if (args?.isTestLeague) {
        return testLeagueHistory;
      }
      if (opts.nflSeasonYear !== currentSeasonYear) {
        return earlierHistory;
      }
      return currentHistory;
    },
  );
}

async function renderResults(seasonYear?: string) {
  const page = await LeagueResultsPage({
    params: Promise.resolve({ leagueId: LEAGUE_ID }),
    searchParams: Promise.resolve(seasonYear == null ? {} : { seasonYear }),
  });
  return render(<ThemeProvider theme={theme}>{page}</ThemeProvider>);
}

describe("LeagueResultsPage", () => {
  beforeEach(() => {
    setup();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the current season year when seasonYear is missing", async () => {
    await renderResults();

    expect(screen.getByRole("heading", { level: 1, name: "League Results" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    expect(screen.getByText("KC")).toBeTruthy();
  });

  it("wraps the Season control under the title below md and keeps it end-aligned", async () => {
    await renderResults();

    const heading = screen.getByRole("heading", { level: 1, name: "League Results" });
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

  it("loads league results for an earlier participation year", async () => {
    await renderResults("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    expect(screen.getByText("SF")).toBeTruthy();
  });

  it("loads a test league's own slate results for a chosen year", async () => {
    setup({ isTestLeague: true });

    await renderResults("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    expect(screen.getByText("BUF")).toBeTruthy();
  });

  it("keeps a book-only year in the control and uses the existing empty copy", async () => {
    await renderResults("2023");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2023");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2023,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    expect(screen.getByText(EMPTY_COPY)).toBeTruthy();
  });

  it("falls back to the current year when seasonYear is unlisted", async () => {
    await renderResults("2025");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2026");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    expect(screen.getByText("KC")).toBeTruthy();
  });

  it("keeps an empty slate year in the control and uses the existing empty copy", async () => {
    setup({ emptyYears: [2024] });

    await renderResults("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(screen.getByText(EMPTY_COPY)).toBeTruthy();
  });

  it("lists only the current year for a superuser with no membership", async () => {
    setup({ membership: null, isSuperuser: true, participationYears: [], bookYears: [] });

    await renderResults();

    const select = screen.getByRole("combobox", { name: "Season" });
    fireEvent.mouseDown(select);
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2024" })).toBeNull();
    expect(participationFindMany).not.toHaveBeenCalled();
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2026,
      callerRole: LeagueMembershipRole.ADMIN,
      callerMembershipId: undefined,
    });
    expect(screen.getByText("KC")).toBeTruthy();
  });

  it("lists participation and book years and omits a year the member was not in", async () => {
    await renderResults();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).getByRole("option", { name: "2026" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
    expect(within(listbox).getByRole("option", { name: "2023" })).toBeTruthy();
    expect(within(listbox).queryByRole("option", { name: "2025" })).toBeNull();
  });

  it("navigates Results when a year is chosen", async () => {
    await renderResults();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    fireEvent.click(screen.getByRole("option", { name: "2024" }));

    expect(push).toHaveBeenCalledWith("/leagues/lg-1/results?seasonYear=2024");
  });

  it("does not read weekly commentary or book rows", async () => {
    await renderResults();

    expect(screen.queryByText(/commentary/i)).toBeNull();
    expect(screen.queryByText(/book/i)).toBeNull();
    expect(getLeaguePeerPickHistory).toHaveBeenCalled();
  });

  it("404s when league access is missing", async () => {
    getLeagueAccess.mockResolvedValue(null);

    await expect(renderResults()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("uses the league's greatest Season year when it is not the clock year", async () => {
    setup({ seasonYears: [2023, 2025], participationYears: [2025], bookYears: [] });

    await renderResults();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2025");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2025,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
  });

  it("404s when the league has no Season row", async () => {
    setup({ seasonYears: [] });

    await expect(renderResults()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("defaults a returning member to their most recent listed year and omits the new season", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderResults();

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    const listbox = screen.getByRole("listbox");
    expect(within(listbox).queryByRole("option", { name: "2026" })).toBeNull();
    expect(within(listbox).getByRole("option", { name: "2024" })).toBeTruthy();
  });

  it("shows a returning member that year's results for a listed year they chose", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [2023],
    });

    await renderResults("2024");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
  });

  it("404s a past-only member when the review year list is empty", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [],
      bookYears: [],
    });

    await expect(renderResults()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("falls a returning member back from the new season year", async () => {
    setup({
      hasCurrentSeasonParticipation: false,
      participationYears: [2024],
      bookYears: [],
    });

    await renderResults("2026");

    expect(screen.getByRole("combobox", { name: "Season" }).textContent).toContain("2024");
    expect(getLeaguePeerPickHistory).toHaveBeenCalledWith(expect.anything(), {
      leagueId: LEAGUE_ID,
      nflSeasonYear: 2024,
      callerRole: LeagueMembershipRole.MEMBER,
      callerMembershipId: "mem-1",
    });
  });
});
