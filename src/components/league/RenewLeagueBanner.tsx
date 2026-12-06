"use client";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { alpha } from "@mui/material/styles";
import { useEffect, useRef, useState } from "react";

const INVITATION_COPY =
  "Renew this league for the new season. Every non-admin member from the ended season gets the existing invitation, once.";

/**
 * Off-season notice for a league admin. The confirm button does not renew yet.
 */
export function RenewLeagueBanner() {
  const [open, setOpen] = useState(false);
  const renewButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      renewButtonRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  function closeDialog() {
    setOpen(false);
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
        onClick={() => setOpen(true)}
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
        Off-season. Renew league.
      </Typography>

      <Dialog
        open={open}
        onClose={closeDialog}
        fullWidth
        maxWidth="sm"
        aria-labelledby="renew-confirm-title"
        slotProps={{ paper: { id: "renew-confirm" } }}
      >
        <DialogTitle id="renew-confirm-title">Renew league</DialogTitle>
        <DialogContent>
          <Typography component="p" variant="body1" color="text.primary">
            {INVITATION_COPY}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button type="button" onClick={closeDialog}>
            Cancel
          </Button>
          <Button type="button" variant="contained" color="primary">
            Renew league
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
