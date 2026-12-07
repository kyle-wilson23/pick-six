/**
 * Applies current-year season participation rows after `migrate dev` / `migrate deploy`.
 * Loads the TypeScript backfill with the `typescript` package already required by Prisma.
 */
const Module = require("module");
const fs = require("fs");
const path = require("path");

const projectRoot = path.join(__dirname, "..");

function registerTsHook() {
  const ts = require("typescript");
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, parent, isMain, options) {
    let rewritten = request;
    if (rewritten.startsWith("@/")) {
      rewritten = path.join(projectRoot, "src", rewritten.slice(2));
    }
    const candidates = [rewritten];
    if (!path.extname(rewritten)) {
      candidates.push(`${rewritten}.ts`, `${rewritten}.tsx`, path.join(rewritten, "index.ts"));
    }
    let lastError;
    for (const candidate of candidates) {
      try {
        return origResolve.call(this, candidate, parent, isMain, options);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  };

  Module._extensions[".ts"] = function (module, filename) {
    const source = fs.readFileSync(filename, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filename,
    });
    module._compile(outputText, filename);
  };
}

async function main() {
  registerTsHook();
  const { PrismaPg } = require("@prisma/adapter-pg");
  const { PrismaClient } = require("@prisma/client");
  const { normalizePgConnectionString } = require(
    path.join(projectRoot, "src/lib/normalize-pg-connection-string.ts"),
  );
  const { backfillSeasonParticipations } = require(
    path.join(projectRoot, "src/lib/league/backfill-season-participations.ts"),
  );

  const url = process.env.DATABASE_URL?.trim() || process.env.DIRECT_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: normalizePgConnectionString(url) }),
  });
  try {
    await backfillSeasonParticipations(prisma, process.env);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { registerTsHook };
