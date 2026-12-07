import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

function modelBlock(schema: string, name: string): string {
  const start = schema.indexOf(`model ${name} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = schema.indexOf("\n}", start);
  expect(end).toBeGreaterThan(start);
  return schema.slice(start, end + 2);
}

describe("SeasonParticipation", () => {
  const schema = readFileSync(join(process.cwd(), "prisma/schema.prisma"), "utf8");
  const migrationFolders = readdirSync(join(process.cwd(), "prisma/migrations")).filter((name) =>
    name.endsWith("_season_participations"),
  );
  const migration = readFileSync(
    join(process.cwd(), "prisma/migrations", migrationFolders[0] ?? "", "migration.sql"),
    "utf8",
  );
  const participation = modelBlock(schema, "SeasonParticipation");
  const membership = modelBlock(schema, "LeagueMembership");
  const backfill = readFileSync(
    join(process.cwd(), "src/lib/league/backfill-season-participations.ts"),
    "utf8",
  );

  it("is one row per membership per year, mapped in snake_case, cascading on membership delete", () => {
    expect(migrationFolders).toHaveLength(1);
    expect(participation).toMatch(/id\s+String\s+@id\s+@default\(cuid\(\)\)/);
    expect(participation).toMatch(
      /leagueMembershipId\s+String\s+@map\("league_membership_id"\)/,
    );
    expect(participation).toMatch(/nflSeasonYear\s+Int\s+@map\("nfl_season_year"\)/);
    expect(participation).toMatch(
      /createdAt\s+DateTime\s+@default\(now\(\)\)\s+@map\("created_at"\)\s+@db\.Timestamptz/,
    );
    expect(participation).toMatch(/@@unique\(\[leagueMembershipId, nflSeasonYear\]\)/);
    expect(participation).toMatch(/@@map\("season_participations"\)/);
    expect(participation).not.toMatch(/seasonId/);
    expect(participation).toMatch(
      /membership\s+LeagueMembership\s+@relation\([\s\S]*onDelete:\s*Cascade/,
    );
    expect(membership).toMatch(/seasonParticipations\s+SeasonParticipation\[\]/);
    expect(migration).toMatch(/CREATE TABLE "season_participations"/);
    expect(migration).toMatch(/"created_at" TIMESTAMPTZ NOT NULL/);
    expect(migration).toMatch(
      /CREATE UNIQUE INDEX "season_participations_league_membership_id_nfl_season_year_key" ON "season_participations"\("league_membership_id", "nfl_season_year"\)/,
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("league_membership_id"\) REFERENCES "league_memberships"\("id"\) ON DELETE CASCADE/,
    );
    expect(migration).not.toMatch(/season_id/);
  });

  it("does not delete the forbidden tables or commit an email address", () => {
    expect(migration).not.toMatch(/\b(INSERT\s+INTO|UPDATE\s+"|DELETE\s+FROM|DROP\s+(TABLE|INDEX))\b/i);
    expect(migration).not.toMatch(/@/);
    expect(migration).not.toMatch(/SUPERUSER/i);
    for (const table of ["leagues", "league_persons", "picks", "book_rows", "audit_log_entries"]) {
      expect(migration).not.toContain(`"${table}"`);
    }
    expect(backfill).not.toMatch(/\.(delete|deleteMany|update|updateMany)\(/);
    expect(
      existsSync(join(process.cwd(), "src/app/api/leagues/[leagueId]/renewal/route.ts")),
    ).toBe(false);
  });
});
