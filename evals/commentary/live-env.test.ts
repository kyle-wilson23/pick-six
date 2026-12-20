import { afterEach, describe, expect, it } from "vitest";

import { assertLiveCommentaryEnv } from "./harness";

const KEYS = [
  "COMMENTARY_MODEL_ID",
  "AI_GATEWAY_API_KEY",
  "COMMENTARY_INPUT_USD_PER_MILLION",
  "COMMENTARY_OUTPUT_USD_PER_MILLION",
] as const;

const originals = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of KEYS) {
    const value = originals[key];
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("live commentary eval env", () => {
  it("fails clearly when COMMENTARY_MODEL_ID is missing", () => {
    delete process.env.COMMENTARY_MODEL_ID;
    process.env.AI_GATEWAY_API_KEY = "test-key";
    process.env.COMMENTARY_INPUT_USD_PER_MILLION = "0.40";
    process.env.COMMENTARY_OUTPUT_USD_PER_MILLION = "1.60";
    expect(() => assertLiveCommentaryEnv()).toThrow(
      /Live commentary eval needs COMMENTARY_MODEL_ID/,
    );
  });

  it("fails clearly when AI_GATEWAY_API_KEY is missing", () => {
    process.env.COMMENTARY_MODEL_ID = "openai/gpt-4.1-mini";
    delete process.env.AI_GATEWAY_API_KEY;
    process.env.COMMENTARY_INPUT_USD_PER_MILLION = "0.40";
    process.env.COMMENTARY_OUTPUT_USD_PER_MILLION = "1.60";
    expect(() => assertLiveCommentaryEnv()).toThrow(
      /Live commentary eval needs AI_GATEWAY_API_KEY/,
    );
  });

  it("fails clearly when the model id is not the production model", () => {
    process.env.COMMENTARY_MODEL_ID = "openai/gpt-4.1";
    process.env.AI_GATEWAY_API_KEY = "test-key";
    process.env.COMMENTARY_INPUT_USD_PER_MILLION = "0.40";
    process.env.COMMENTARY_OUTPUT_USD_PER_MILLION = "1.60";
    expect(() => assertLiveCommentaryEnv()).toThrow(
      /Live commentary eval keeps the production model openai\/gpt-4.1-mini/,
    );
  });
});
