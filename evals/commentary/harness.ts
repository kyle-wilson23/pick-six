import { CommentaryRunStatus, Prisma } from "@prisma/client";
import { vi } from "vitest";
import { createHarness } from "vitest-evals";

import type { CommentaryLine } from "@/lib/commentary/line-schema";
import type { CommentaryWeekViewRow } from "@/lib/commentary/week-view";

import type { CommentaryGoldenCase } from "./case-types";

type StoredRun = {
  id: string;
  leagueId: string;
  nflSeasonYear: number;
  weekNumber: number;
  status: CommentaryRunStatus;
  stopReason: string | null;
  spendUsd: Prisma.Decimal;
  sentences: string[];
};

const PRODUCTION_MODEL_ID = "openai/gpt-4.1-mini";

const runtime = {
  book: [] as CommentaryWeekViewRow[],
  fixtureLines: [] as CommentaryLine[],
  generateTextCalls: 0,
  row: null as StoredRun | null,
};

const mocks = vi.hoisted(() => ({
  generateText: vi.fn(),
  ensureLeaguePersons: vi.fn(),
  loadCommentaryWeekView: vi.fn(),
  findUnique: vi.fn(),
  findMany: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  leagueFindUnique: vi.fn(),
  logEvent: vi.fn(),
}));

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return {
    ...actual,
    generateText: (...args: unknown[]) => mocks.generateText(...args),
  };
});

vi.mock("@/lib/commentary/ensure-league-persons", () => ({
  ensureLeaguePersons: (...args: unknown[]) => mocks.ensureLeaguePersons(...args),
}));

vi.mock("@/lib/commentary/week-view", async () => {
  const actual = await vi.importActual<typeof import("@/lib/commentary/week-view")>(
    "@/lib/commentary/week-view",
  );
  return {
    ...actual,
    loadCommentaryWeekView: (...args: unknown[]) => mocks.loadCommentaryWeekView(...args),
  };
});

vi.mock("@/lib/db", () => ({
  prisma: {
    commentaryRun: {
      findUnique: (...args: unknown[]) => mocks.findUnique(...args),
      findMany: (...args: unknown[]) => mocks.findMany(...args),
      create: (...args: unknown[]) => mocks.create(...args),
      update: (...args: unknown[]) => mocks.update(...args),
    },
    league: {
      findUnique: (...args: unknown[]) => mocks.leagueFindUnique(...args),
    },
  },
}));

vi.mock("@/lib/logging/log-event", () => ({
  logEvent: (...args: unknown[]) => mocks.logEvent(...args),
}));

function fixtureMode(): boolean {
  return process.env.COMMENTARY_EVAL_MODE === "fixture";
}

function missingLiveEnv(): string | null {
  const required = [
    "COMMENTARY_MODEL_ID",
    "AI_GATEWAY_API_KEY",
    "COMMENTARY_INPUT_USD_PER_MILLION",
    "COMMENTARY_OUTPUT_USD_PER_MILLION",
  ] as const;
  for (const key of required) {
    if ((process.env[key] ?? "").trim() === "") {
      return `Live commentary eval needs ${key}. Set the commentary gateway env, or run npm run eval:commentary:fixture.`;
    }
  }
  if (process.env.COMMENTARY_MODEL_ID?.trim() !== PRODUCTION_MODEL_ID) {
    return `Live commentary eval keeps the production model ${PRODUCTION_MODEL_ID}.`;
  }
  return null;
}

function modelResult(lines: CommentaryLine[]) {
  return {
    output: { lines },
    totalUsage: { inputTokens: 1_000, outputTokens: 20 },
  };
}

function resetStore(goldenCase: CommentaryGoldenCase): void {
  runtime.book = goldenCase.book;
  runtime.fixtureLines = goldenCase.fixtureLines;
  runtime.generateTextCalls = 0;
  runtime.row = null;
  mocks.ensureLeaguePersons.mockResolvedValue(0);
  mocks.findMany.mockResolvedValue([]);
  mocks.loadCommentaryWeekView.mockImplementation(async () => runtime.book);
  mocks.leagueFindUnique.mockResolvedValue({
    commentaryWeeklyCeilingUsd: new Prisma.Decimal(1),
  });
  mocks.findUnique.mockImplementation(async () => runtime.row);
  mocks.create.mockImplementation(async ({ data }: { data: Omit<StoredRun, "id"> }) => {
    runtime.row = {
      id: "eval-run",
      leagueId: data.leagueId,
      nflSeasonYear: data.nflSeasonYear,
      weekNumber: data.weekNumber,
      status: data.status,
      stopReason: data.stopReason ?? null,
      spendUsd: data.spendUsd ?? new Prisma.Decimal(0),
      sentences: data.sentences ?? [],
    };
    return runtime.row;
  });
  mocks.update.mockImplementation(async ({ data }: { data: Partial<StoredRun> }) => {
    runtime.row = { ...runtime.row!, ...data };
    return runtime.row;
  });
}

async function liveGenerateText(...args: unknown[]) {
  runtime.generateTextCalls += 1;
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return actual.generateText(...(args as Parameters<typeof actual.generateText>));
}

async function fixtureGenerateText() {
  runtime.generateTextCalls += 1;
  return modelResult(runtime.fixtureLines);
}

mocks.generateText.mockImplementation((...args: unknown[]) => {
  if (fixtureMode()) return fixtureGenerateText();
  return liveGenerateText(...args);
});

export function commentaryEvalGenerateTextCalls(): number {
  return runtime.generateTextCalls;
}

export function assertLiveCommentaryEnv(): void {
  const missing = missingLiveEnv();
  if (missing != null) throw new Error(missing);
}

export const commentaryHarness = createHarness<CommentaryGoldenCase, string[]>({
  name: "weekly-commentary",
  run: async ({ input, setArtifact }) => {
    if (!fixtureMode()) assertLiveCommentaryEnv();
    resetStore(input);
    const { runCommentary } = await import("@/lib/commentary/run-commentary");
    const result = await runCommentary({
      leagueId: `eval-${input.name}`,
      nflSeasonYear: input.digest.year,
      weekNumber: input.digest.week,
    });
    if (runtime.row?.status !== CommentaryRunStatus.COMPLETED) {
      throw new Error(
        `commentary eval run is ${runtime.row?.status ?? "missing"}, not COMPLETED`,
      );
    }
    const stored = runtime.row.sentences;
    setArtifact("mode", fixtureMode() ? "fixture" : "live");
    setArtifact("generateTextCalls", runtime.generateTextCalls);
    setArtifact("storedStatus", runtime.row?.status ?? null);
    return {
      output: stored,
      events: [
        { type: "message", role: "user", content: input.name },
        { type: "message", role: "assistant", content: stored.join("\n") },
      ],
      usage: {
        provider: "openai",
        model: PRODUCTION_MODEL_ID,
      },
    };
  },
});
