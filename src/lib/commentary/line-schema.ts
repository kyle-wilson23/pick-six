import { z } from "zod";

/**
 * A count the app can recompute: one filter shared by every named year, and a count per year.
 * Every filter key is required and nullable (null does not restrict) so AI Gateway
 * structured output lists every property under `required`.
 */
export const countClaimSchema = z.object({
  personId: z.string().nullable(),
  outcome: z.enum(["WIN", "LOSS", "TIE"]).nullable(),
  points: z.number().nullable(),
  team: z.string().nullable(),
  weekFrom: z.number().int().nullable(),
  weekTo: z.number().int().nullable(),
  years: z.array(
    z.object({
      year: z.number().int(),
      count: z.number().int(),
    }),
  ),
});

/**
 * One model line: the sentence plus the cells it claims.
 * `team` is required and nullable so AI Gateway structured output lists every
 * property under `required` (optional Zod keys are rejected as incomplete).
 * `count` is null unless the sentence states a count.
 */
export const commentaryLineSchema = z.object({
  sentence: z.string(),
  personId: z.string(),
  year: z.number().int(),
  week: z.number().int(),
  outcome: z.enum(["WIN", "LOSS", "TIE"]),
  points: z.number(),
  team: z.string().nullable(),
  count: countClaimSchema.nullable(),
});

/** `Output.object` payload: a Zod list of lines. */
export const commentaryLineListSchema = z.object({
  lines: z.array(commentaryLineSchema),
});

export type CountClaim = z.infer<typeof countClaimSchema>;
export type CommentaryLine = z.infer<typeof commentaryLineSchema>;
