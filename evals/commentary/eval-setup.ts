import { config } from "dotenv";
import { existsSync } from "node:fs";

for (const file of [".env", ".env.local"]) {
  if (existsSync(file)) {
    config({ path: file, override: false });
  }
}

if (process.env.COMMENTARY_EVAL_MODE === "fixture") {
  process.env.COMMENTARY_MODEL_ID ||= "openai/gpt-4.1-mini";
  process.env.AI_GATEWAY_API_KEY ||= "fixture-eval-no-gateway";
  process.env.COMMENTARY_INPUT_USD_PER_MILLION ||= "0.40";
  process.env.COMMENTARY_OUTPUT_USD_PER_MILLION ||= "1.60";
}
