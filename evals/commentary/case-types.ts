import type { CommentaryLine } from "@/lib/commentary/line-schema";
import type { CommentaryWeekViewRow } from "@/lib/commentary/week-view";

/** One repo golden case: book or fixture note, expected pass/fail, and failure-mode name. */
export type CommentaryGoldenCase = {
  name: string;
  failureMode: string;
  expected: "pass" | "fail";
  digest: { year: number; week: number };
  book: CommentaryWeekViewRow[];
  /** Stored or fixture note scored by the deterministic assertions. */
  note: string[];
  /** Model lines returned by the fixture `generateText` stub. */
  fixtureLines: CommentaryLine[];
};
