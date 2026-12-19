import type { CommentaryRunStatus } from "@prisma/client";

type CommentaryRunSentences = { status: CommentaryRunStatus; sentences: string[] };

type CommentaryRunNote = CommentaryRunSentences & { stopReason?: string | null };

/** Proved sentences and the quiet line are stored on a completed run. A stop stays hidden. */
export function digestCommentarySentences(run: CommentaryRunSentences | null): string[] {
  if (run == null || run.status !== "COMPLETED") return [];
  return run.sentences;
}

/** Weekly Email shows a completed run only while the hold is on. Debug off and a stop stay blank. */
export function heldCommentarySentences(args: {
  commentaryDebug: boolean;
  run: CommentaryRunSentences | null;
}): string[] {
  if (!args.commentaryDebug) return [];
  return digestCommentarySentences(args.run);
}

/** Sentences and quiet reason for the admin held note. The reason is omitted when the note is hidden. */
export function heldCommentaryNote(args: {
  commentaryDebug: boolean;
  run: CommentaryRunNote | null;
}): { sentences: string[]; stopReason: string | null } {
  const sentences = heldCommentarySentences(args);
  return {
    sentences,
    stopReason: sentences.length > 0 ? (args.run?.stopReason ?? null) : null,
  };
}
