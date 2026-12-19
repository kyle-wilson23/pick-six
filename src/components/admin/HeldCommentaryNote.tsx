"use client";

import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type HeldCommentaryNoteProps = {
  sentences: string[];
  stopReason?: string | null;
};

/** Printable sentences already chosen for this week. An empty list is a stop or a hidden note. */
export function HeldCommentaryNote({ sentences, stopReason }: HeldCommentaryNoteProps) {
  if (sentences.length === 0) return null;

  const quietReason =
    stopReason != null && stopReason.trim() !== "" ? stopReason : null;

  return (
    <Stack spacing={0.5}>
      <Stack component="ul" spacing={0.5} sx={{ my: 0, pl: 2.5 }}>
        {sentences.map((sentence, index) => (
          <Typography key={`${index}-${sentence}`} component="li" variant="body2">
            {sentence}
          </Typography>
        ))}
      </Stack>
      {quietReason != null ? (
        <Typography variant="body2" color="text.secondary">
          {quietReason}
        </Typography>
      ) : null}
    </Stack>
  );
}
