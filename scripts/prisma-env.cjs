/**
 * Prisma CLI only loads `.env` from the project root, not `.env.local` (Next.js does).
 * Load both so DATABASE_URL / DIRECT_URL can live only in `.env.local` for local dev.
 */
const { config } = require("dotenv");
const { existsSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) {
    config({ path: file, override: true });
  }
}

// `schema.prisma` requires `DIRECT_URL` for Neon (pooled vs direct). Local / single-URL setups
// often only set `DATABASE_URL`; mirroring avoids P1012 when using this wrapper.
if (!process.env.DIRECT_URL?.trim() && process.env.DATABASE_URL?.trim()) {
  process.env.DIRECT_URL = process.env.DATABASE_URL;
}

function runPrismaEnv(args, spawnSyncImpl = spawnSync) {
  const result = spawnSyncImpl("npx", ["prisma", ...args], {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });

  const status = result.status ?? 1;
  const skipsBackfill = args.includes("--help") || args.includes("--create-only");
  const appliesMigration =
    status === 0 &&
    !skipsBackfill &&
    args[0] === "migrate" &&
    (args[1] === "dev" || args[1] === "deploy");
  if (!appliesMigration) {
    return status;
  }

  const generated = spawnSyncImpl("npx", ["prisma", "generate"], {
    stdio: "inherit",
    shell: true,
    env: process.env,
  });
  if ((generated.status ?? 1) !== 0) {
    return generated.status ?? 1;
  }

  const backfill = spawnSyncImpl(
    process.execPath,
    [join(__dirname, "run-season-participation-backfill.cjs")],
    {
      stdio: "inherit",
      env: process.env,
    },
  );
  return backfill.status ?? 1;
}

if (require.main === module) {
  process.exit(runPrismaEnv(process.argv.slice(2)));
}

module.exports = { runPrismaEnv };
