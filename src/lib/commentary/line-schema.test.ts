import { Output } from "ai";
import { describe, expect, it } from "vitest";

import { commentaryLineListSchema, commentaryLineSchema } from "./line-schema";

describe("commentaryLineSchema", () => {
  it("accepts a string team or null, and rejects a missing team", () => {
    expect(commentaryLineSchema.parse({
      sentence: "Alice took Buffalo for two.",
      personId: "p1",
      year: 2026,
      week: 13,
      outcome: "WIN",
      points: 2,
      team: "BUF",
    }).team).toBe("BUF");
    expect(commentaryLineSchema.parse({
      sentence: "Alice's result had no team.",
      personId: "p1",
      year: 2026,
      week: 13,
      outcome: "LOSS",
      points: 0,
      team: null,
    }).team).toBeNull();
    expect(
      commentaryLineSchema.safeParse({
        sentence: "Missing team key.",
        personId: "p1",
        year: 2026,
        week: 13,
        outcome: "WIN",
        points: 1,
      }).success,
    ).toBe(false);
  });

  it("lists every line property under required for AI Gateway structured output", async () => {
    const responseFormat = await Output.object({ schema: commentaryLineListSchema }).responseFormat;
    expect(responseFormat.type).toBe("json");
    if (responseFormat.type !== "json") return;

    const schema = responseFormat.schema as {
      properties?: {
        lines?: {
          items?: {
            properties?: Record<string, unknown>;
            required?: string[];
          };
        };
      };
    };
    const item = schema.properties?.lines?.items;
    expect(item?.properties).toBeDefined();
    const propertyKeys = Object.keys(item!.properties!).sort();
    expect(propertyKeys).toEqual(
      ["outcome", "personId", "points", "sentence", "team", "week", "year"].sort(),
    );
    expect([...item!.required!].sort()).toEqual(propertyKeys);
  });
});
