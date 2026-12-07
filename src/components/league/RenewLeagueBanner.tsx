"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { alpha, useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const INVITATION_COPY =
  "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once.";

const OFF_SEASON_ANNOUNCEMENT = "Off-season. Renew league.";
const RENEWED_ANNOUNCEMENT = "League renewed. Invitations sent.";
const RENEW_FAILED = "The league was not renewed. Try again.";

async function readErrorMessage(response: Response): Promise<string | null> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("error" in body)) {
      return null;
    }
    const message = (body as { error?: { message?: unknown } }).error?.message;
    return typeof message === "string" ? message : null;
  } catch {
    return null;
  }
}

/**
 * Off-season notice for a league admin. Confirm opens the next season and invites ended-year members.
 */
export function RenewLeagueBanner({ leagueId }: { leagueId: string }) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("md"));
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [announcement, setAnnouncement] = useState(OFF_SEASON_ANNOUNCEMENT);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const renewButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      renewButtonRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  function closeDialog() {
    setOpen(false);
  }

  function openDialog() {
    setDialogError(null);
    setOpen(true);
  }

  async function confirmRenewal() {
    if (pendingRef.current) {
      return;
    }
    pendingRef.current = true;
    setPending(true);
    setDialogError(null);
    try {
      const response = await fetch(`/api/leagues/${leagueId}/renewal`, {
        method: "POST",
        credentials: "include",
      });
      if (response.status === 200) {
        setAnnouncement(RENEWED_ANNOUNCEMENT);
        setOpen(false);
        router.refresh();
        return;
      }
      if (response.status === 409) {
        setOpen(false);
        router.refresh();
        return;
      }
      if (response.status === 401 || response.status === 403) {
        setDialogError(await readErrorMessage(response));
        return;
      }
      setDialogError(RENEW_FAILED);
    } catch {
      setDialogError(RENEW_FAILED);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return (
    <Stack
      component="section"
      aria-label="Off-season"
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      alignItems={{ xs: "stretch", md: "center" }}
      justifyContent="space-between"
      sx={(theme) => ({
        position: "relative",
        px: 2,
        py: 2,
        borderRadius: "16px",
        border: "1px solid",
        borderColor: theme.palette.accent.gold,
        bgcolor: alpha(theme.palette.accent.gold, 0.1),
        boxShadow: "none",
      })}
    >
      <Stack spacing={0.5} sx={{ flex: "1 1 auto", minWidth: 0 }}>
        <Typography component="p" variant="subtitle1" color="text.primary" fontWeight={700}>
          Off-season
        </Typography>
        <Typography component="p" variant="body1" color="text.primary">
          This season is over. Renew this league for the new season.
        </Typography>
      </Stack>

      <Button
        ref={renewButtonRef}
        type="button"
        variant="contained"
        disableElevation
        onClick={openDialog}
        sx={(theme) => ({
          flexShrink: 0,
          width: { xs: "100%", md: "auto" },
          minWidth: { md: 200 },
          "&&, &&:hover": {
            bgcolor: theme.palette.accent.gold,
            color: "#000000",
            boxShadow: "none",
          },
          "&&:active": {
            bgcolor: theme.palette.accent.goldDark,
            color: "#000000",
            boxShadow: "none",
          },
        })}
      >
        Renew league
      </Button>

      <Typography
        component="span"
        role="status"
        aria-live="polite"
        sx={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          whiteSpace: "nowrap",
          border: 0,
          pointerEvents: "none",
        }}
      >
        {announcement}
      </Typography>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullScreen={fullScreen}
        fullWidth
        maxWidth="sm"
        aria-labelledby="renew-confirm-title"
        slotProps={{ paper: { id: "renew-confirm" } }}
      >
        <DialogTitle id="renew-confirm-title">Renew league</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Typography component="p" variant="body1" color="text.primary">
              {INVITATION_COPY}
            </Typography>
            {dialogError ? (
              <Typography component="p" variant="body1" color="error" role="alert">
                {dialogError}
              </Typography>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={closeDialog}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="contained"
            color="primary"
            disabled={pending}
            onClick={() => void confirmRenewal()}
          >
            Renew league
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
