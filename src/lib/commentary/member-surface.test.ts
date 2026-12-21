import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      found.push(...filesUnder(path));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      found.push(path);
    }
  }
  return found;
}

describe("member surfaces", () => {
  it("league member pages do not call the model or show the note", () => {
    const root = join(process.cwd(), "src/app/(app)/leagues/[leagueId]");
    const memberFiles = filesUnder(root).filter((path) => !path.includes(`${join("admin")}`));
    expect(memberFiles.length).toBeGreaterThan(0);
    for (const path of memberFiles) {
      const source = readFileSync(path, "utf8");
      expect(source).not.toMatch(/runCommentary|generateText|from ["']ai["']/);
      expect(source).not.toContain("Quiet week. Nothing new for the record book.");
    }
  });

  it("member routes and scoring readers do not reference the book", () => {
    const standings = readFileSync(
      join(process.cwd(), "src/app/(app)/leagues/[leagueId]/standings/page.tsx"),
      "utf8",
    );
    expect(standings).toContain("getLeagueCurrentSeasonYear");
    expect(standings).toContain("getLeagueStandings");
    expect(standings).toContain("getBookYearStandings");
    expect(standings).not.toContain("getCurrentNflSeasonYear");
    expect(standings).toContain("omitCurrentYear");
    expect(standings).not.toMatch(/runCommentary|loadCommentaryWeekView/);

    const history = readFileSync(
      join(process.cwd(), "src/app/(app)/leagues/[leagueId]/history/page.tsx"),
      "utf8",
    );
    expect(history).toContain("getLeagueCurrentSeasonYear");
    expect(history).toContain("getPersonalPickHistory");
    expect(history).toContain("getPersonalBookPickHistory");
    expect(history).not.toContain("getCurrentNflSeasonYear");
    expect(history).toContain("reviewMembershipId");
    expect(history).not.toMatch(/runCommentary|loadCommentaryWeekView/);

    const results = readFileSync(
      join(process.cwd(), "src/app/(app)/leagues/[leagueId]/results/page.tsx"),
      "utf8",
    );
    expect(results).toContain("getLeagueCurrentSeasonYear");
    expect(results).toContain("getLeaguePeerPickHistory");
    expect(results).not.toContain("getCurrentNflSeasonYear");
    expect(results).toContain("omitCurrentYear");
    expect(results).not.toMatch(/bookRow|book_rows|BookRow/);
    expect(results).not.toMatch(/runCommentary|loadCommentaryWeekView/);
    const readers = [
      "src/lib/scoring/get-league-standings.ts",
      "src/lib/scoring/get-league-peer-pick-history.ts",
      "src/lib/scoring/get-personal-pick-history.ts",
    ];
    for (const relative of readers) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      expect(source).toContain("nflSeasonYear");
      expect(source).toMatch(/pick/i);
      expect(source).not.toMatch(/bookRow|book_rows|BookRow/);
      expect(source).not.toMatch(/runCommentary|loadCommentaryWeekView|commentary/);
    }
  });

  it("does not add a chat route", () => {
    const chatRoutes = filesUnder(join(process.cwd(), "src/app")).filter((path) =>
      path.includes(`${join("chat")}`),
    );
    expect(chatRoutes).toEqual([]);
  });

  it("app routes do not mention the screenshot scripts", () => {
    const scriptNames = ["print", "accept"].map((verb) => `${verb}-season-screenshot`);
    const appFiles = filesUnder(join(process.cwd(), "src/app"));
    expect(appFiles.length).toBeGreaterThan(0);
    const hits = appFiles.filter((path) => {
      const source = readFileSync(path, "utf8");
      return scriptNames.some((name) => source.includes(name));
    });
    expect(hits).toEqual([]);
  });
});
