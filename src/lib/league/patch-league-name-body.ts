import { z } from "zod";

import { LEAGUE_NAME_MAX_LENGTH } from "@/lib/league/create-league-body";

/** PATCH `/api/leagues/[leagueId]` JSON body (Story 14.1). */
export const patchLeagueNameBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a league name.")
      .max(LEAGUE_NAME_MAX_LENGTH, "Name is too long"),
  })
  .strict();

export type PatchLeagueNameBody = z.infer<typeof patchLeagueNameBodySchema>;
