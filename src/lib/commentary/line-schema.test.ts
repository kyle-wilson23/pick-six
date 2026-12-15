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
      count: null,
    }).team).toBe("BUF");
    expect(commentaryLineSchema.parse({
      sentence: "Alice's result had no team.",
      personId: "p1",
      year: 2026,
      week: 13,
      outcome: "LOSS",
      points: 0,
      team: null,
      count: null,
    }).team).toBeNull();
    expect(
      commentaryLineSchema.safeParse({
        sentence: "Missing team key.",
        personId: "p1",
        year: 2026,
        week: 13,
        outcome: "WIN",
        points: 1,
        count: null,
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
      ["count", "outcome", "personId", "points", "sentence", "team", "week", "year"].sort(),
    );
    expect([...item!.required!].sort()).toEqual(propertyKeys);
  });

  it("lists every count claim property under required, with years as an array", async () => {
    const responseFormat = (await Output.object({ schema: commentaryLineListSchema })
      .responseFormat) as { type: string; schema?: unknown };
    expect(responseFormat.type).toBe("json");
    const schema = responseFormat.schema as {
      properties: {
        lines: {
          items: {
            properties: { count: Record<string, unknown> };
          };
        };
      };
    };
    const countSchema = JSON.stringify(schema.properties.lines.items.properties.count);
    const claim = JSON.parse(countSchema) as {
      anyOf?: { type?: string; properties?: Record<string, unknown>; required?: string[] }[];
    };
    const object = claim.anyOf?.find((branch) => branch.type === "object");
    expect(object?.properties).toBeDefined();
    const keys = Object.keys(object!.properties!).sort();
    expect(keys).toEqual(
      ["outcome", "personId", "points", "team", "weekFrom", "weekTo", "years"].sort(),
    );
    expect([...object!.required!].sort()).toEqual(keys);
    expect(claim.anyOf?.some((branch) => branch.type === "null")).toBe(true);
  });

  it("accepts a null count or a claim, and rejects a missing count", () => {
    const base = {
      sentence: "s",
      personId: "p1",
      year: 2026,
      week: 4,
      outcome: "WIN" as const,
      points: 2,
      team: null,
    };
    expect(commentaryLineSchema.parse({ ...base, count: null }).count).toBeNull();
    const claim = {
      personId: null,
      outcome: "WIN" as const,
      points: 2,
      team: null,
      weekFrom: 1,
      weekTo: 4,
      years: [{ year: 2026, count: 6 }],
    };
    expect(commentaryLineSchema.parse({ ...base, count: claim }).count).toEqual(claim);
    expect(commentaryLineSchema.safeParse(base).success).toBe(false);
  });
});
