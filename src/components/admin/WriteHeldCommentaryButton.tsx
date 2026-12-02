"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useState } from "react";

type WriteHeldCommentaryButtonProps = {
  leagueId: string;
  commentaryDebug: boolean;
};

type ApiError = { error?: { message?: string } };

function errorMessageFrom(data: unknown): string {
  const message =
    typeof data === "object" && data !== null && "error" in data
      ? (data as ApiError).error?.message
      : undefined;
  return typeof message === "string" ? message : "Request failed";
}

/** Ask the server to store this week's note. The Tuesday digest is not sent. */
export function WriteHeldCommentaryButton({
  leagueId,
  commentaryDebug,
}: WriteHeldCommentaryButtonProps) {
  const router = useRouter();
  const [writing, setWriting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!commentaryDebug) {
    return null;
  }

  async function onWrite() {
    setWriting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/commentary-run`, { method: "POST" });
      const data: unknown = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(errorMessageFrom(data));
        return;
      }
      router.refresh();
    } catch {
      setErrorMessage("Request failed");
    } finally {
      setWriting(false);
    }
  }

  return (
    <Stack spacing={0.5}>
      <Button variant="outlined" disabled={writing} onClick={() => void onWrite()}>
        {writing ? "Writing the note…" : "Write the held note"}
      </Button>
      {errorMessage ? (
        <Typography variant="body2" color="error" role="alert">
          {errorMessage}
        </Typography>
      ) : null}
    </Stack>
  );
}
