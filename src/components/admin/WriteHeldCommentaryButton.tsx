"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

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

function notStoredMessage(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("status" in data)) {
    return "Note was not stored";
  }
  if ((data as { status?: unknown }).status === "COMPLETED") {
    return null;
  }
  const stopReason =
    "stopReason" in data ? (data as { stopReason?: unknown }).stopReason : undefined;
  return typeof stopReason === "string" && stopReason.trim() !== ""
    ? stopReason
    : "Note was not stored";
}

/** Ask the server to store this week's note. The Tuesday digest is not sent. */
export function WriteHeldCommentaryButton({
  leagueId,
  commentaryDebug,
}: WriteHeldCommentaryButtonProps) {
  const router = useRouter();
  const writingRef = useRef(false);
  const [writing, setWriting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!commentaryDebug) {
    return null;
  }

  async function onWrite() {
    if (writingRef.current) {
      return;
    }
    writingRef.current = true;
    setWriting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/leagues/${leagueId}/commentary-run`, { method: "POST" });
      const data: unknown = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(errorMessageFrom(data));
        return;
      }
      const notStored = notStoredMessage(data);
      if (notStored != null) {
        setErrorMessage(notStored);
        return;
      }
      router.refresh();
    } catch {
      setErrorMessage("Request failed");
    } finally {
      writingRef.current = false;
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
