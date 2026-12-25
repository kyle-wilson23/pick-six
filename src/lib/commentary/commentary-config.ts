import "server-only";

import { Prisma } from "@prisma/client";

/** Documented $1 default for `League.commentaryWeeklyCeilingUsd`. Runs read the league column. */
export const COMMENTARY_CEILING_USD = new Prisma.Decimal(1);

const MODEL_ID = "COMMENTARY_MODEL_ID";
const GATEWAY_KEY = "AI_GATEWAY_API_KEY";
const INPUT_PRICE = "COMMENTARY_INPUT_USD_PER_MILLION";
const OUTPUT_PRICE = "COMMENTARY_OUTPUT_USD_PER_MILLION";
const REASONING_EFFORT = "COMMENTARY_REASONING_EFFORT";

export const COMMENTARY_REASONING_EFFORTS = [
  "none",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;

export type CommentaryReasoningEffort = (typeof COMMENTARY_REASONING_EFFORTS)[number];

export type CommentaryPrices = {
  inputUsdPerMillion: Prisma.Decimal;
  outputUsdPerMillion: Prisma.Decimal;
};

export type CommentaryConfig =
  | ({
      callable: true;
      modelId: string;
      reasoningEffort: CommentaryReasoningEffort | null;
    } & CommentaryPrices)
  | {
      callable: false;
      stopReason: string;
    };

function parseReasoningEffort(
  raw: string | undefined,
): CommentaryReasoningEffort | null | "invalid" {
  const trimmed = raw?.trim() ?? "";
  if (trimmed === "") return null;
  if ((COMMENTARY_REASONING_EFFORTS as readonly string[]).includes(trimmed)) {
    return trimmed as CommentaryReasoningEffort;
  }
  return "invalid";
}

function parseUsdPerMillion(raw: string | undefined): Prisma.Decimal | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  try {
    const price = new Prisma.Decimal(trimmed);
    if (!price.isFinite()) return null;
    return price;
  } catch {
    return null;
  }
}

export function readCommentaryConfig(
  env: Record<string, string | undefined> = process.env,
): CommentaryConfig {
  const modelId = env[MODEL_ID]?.trim() ?? "";
  if (modelId === "") {
    return { callable: false, stopReason: `missing ${MODEL_ID}` };
  }
  const apiKey = env[GATEWAY_KEY]?.trim() ?? "";
  if (apiKey === "") {
    return { callable: false, stopReason: `missing ${GATEWAY_KEY}` };
  }
  const inputUsdPerMillion = parseUsdPerMillion(env[INPUT_PRICE]);
  if (inputUsdPerMillion == null) {
    return { callable: false, stopReason: `missing or non-numeric ${INPUT_PRICE}` };
  }
  const outputUsdPerMillion = parseUsdPerMillion(env[OUTPUT_PRICE]);
  if (outputUsdPerMillion == null) {
    return { callable: false, stopReason: `missing or non-numeric ${OUTPUT_PRICE}` };
  }
  const reasoningEffort = parseReasoningEffort(env[REASONING_EFFORT]);
  if (reasoningEffort === "invalid") {
    return { callable: false, stopReason: `invalid ${REASONING_EFFORT}` };
  }
  return {
    callable: true,
    modelId,
    reasoningEffort,
    inputUsdPerMillion,
    outputUsdPerMillion,
  };
}
