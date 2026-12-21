"use client";

import EditIcon from "@mui/icons-material/Edit";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useRouter } from "next/navigation";
import type { FormEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { LEAGUE_NAME_MAX_LENGTH } from "@/lib/league/create-league-body";

const BLANK_NAME_ERROR = "Enter a league name.";
const TAKEN_NAME_ERROR = "Another league already has this name.";
const INLINE_ERROR_COLOR = "#EF5350";

type ApiError = { error?: { code?: string; message?: string } };

type LeagueNameSettingsProps = {
  leagueId: string;
  leagueName: string;
};

async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("error" in body)) {
      return null;
    }
    const message = (body as ApiError).error?.message;
    return typeof message === "string" ? message : null;
  } catch {
    return null;
  }
}

export function LeagueNameSettings({ leagueId, leagueName }: LeagueNameSettingsProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("md"));
  const router = useRouter();
  const [displayedName, setDisplayedName] = useState(leagueName);
  const [open, setOpen] = useState(false);
  const [draftName, setDraftName] = useState(leagueName);
  const [pending, setPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    setDisplayedName(leagueName);
  }, [leagueName]);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      editButtonRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  function closeDialog() {
    if (pendingRef.current) {
      return;
    }
    setOpen(false);
    setErrorMessage(null);
  }

  function openDialog() {
    setDraftName(displayedName);
    setErrorMessage(null);
    setOpen(true);
  }

  async function saveName() {
    if (pendingRef.current) {
      return;
    }
    if (!draftName.trim()) {
      setErrorMessage(BLANK_NAME_ERROR);
      return;
    }

    pendingRef.current = true;
    setPending(true);
    setErrorMessage(null);
    try {
      const response = await fetch(`/api/leagues/${leagueId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: draftName }),
      });
      if (response.status === 200) {
        const data: unknown = await response.json().catch(() => ({}));
        const savedName =
          typeof data === "object" &&
          data !== null &&
          "name" in data &&
          typeof (data as { name?: unknown }).name === "string"
            ? (data as { name: string }).name
            : draftName.trim();
        setDisplayedName(savedName);
        setOpen(false);
        router.refresh();
        return;
      }
      if (response.status === 409) {
        setErrorMessage(TAKEN_NAME_ERROR);
        return;
      }
      const message = await readErrorMessage(response);
      setErrorMessage(message ?? "Request failed");
    } catch {
      setErrorMessage("Request failed");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void saveName();
  }

  function onFieldKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      void saveName();
    }
  }

  return (
    <div>
      <Typography component="dt" variant="subtitle2">
        League name
      </Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography component="dd" variant="body1">
          {displayedName}
        </Typography>
        <IconButton
          ref={editButtonRef}
          type="button"
          aria-label="Edit league name"
          onClick={openDialog}
          sx={{ minWidth: 44, minHeight: 44 }}
        >
          <EditIcon />
        </IconButton>
      </Stack>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="sm"
        aria-labelledby="edit-league-name-title"
      >
        <DialogTitle id="edit-league-name-title">Edit league name</DialogTitle>
        <DialogContent>
          <Stack component="form" spacing={1} sx={{ pt: 1 }} onSubmit={onSubmit}>
            <Typography component="label" htmlFor="edit-league-name-field" variant="subtitle2">
              League name
            </Typography>
            <TextField
              id="edit-league-name-field"
              autoFocus
              fullWidth
              hiddenLabel
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              onKeyDown={onFieldKeyDown}
              disabled={pending}
              error={Boolean(errorMessage)}
              helperText={errorMessage}
              slotProps={{
                htmlInput: { maxLength: LEAGUE_NAME_MAX_LENGTH },
                formHelperText: { sx: { color: INLINE_ERROR_COLOR } },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={closeDialog} disabled={pending}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="contained"
            color="primary"
            disabled={pending}
            onClick={() => void saveName()}
          >
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
