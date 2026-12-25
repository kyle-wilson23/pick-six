"use client";

import FormControl from "@mui/material/FormControl";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

type SeasonYearSelectSurface = "standings" | "history" | "results";

const visuallyHiddenSx = {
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
} as const;

type SeasonYearSelectProps = {
  leagueId: string;
  years: number[];
  value: number;
  /** Defaults to Standings so 13.1 mounts stay unchanged. */
  surface?: SeasonYearSelectSurface;
};

type StoredSeasonYear = {
  year: number;
  announcement: string;
};

function storeEvent(surface: SeasonYearSelectSurface) {
  return `pick-six-${surface}-season-year`;
}

function seasonYearStorageKey(surface: SeasonYearSelectSurface, leagueId: string) {
  return `${surface}SeasonYear:${leagueId}`;
}

function readStoredSeasonYear(
  surface: SeasonYearSelectSurface,
  leagueId: string,
): StoredSeasonYear | null {
  const raw = sessionStorage.getItem(seasonYearStorageKey(surface, leagueId));
  if (raw == null) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "year" in parsed &&
      "announcement" in parsed &&
      typeof parsed.year === "number" &&
      typeof parsed.announcement === "string"
    ) {
      return { year: parsed.year, announcement: parsed.announcement };
    }
  } catch {
    return null;
  }
  return null;
}

function subscribeSeasonYear(surface: SeasonYearSelectSurface, onStoreChange: () => void) {
  const eventName = storeEvent(surface);
  window.addEventListener(eventName, onStoreChange);
  return () => window.removeEventListener(eventName, onStoreChange);
}

function getAnnouncementSnapshot(
  surface: SeasonYearSelectSurface,
  leagueId: string,
  value: number,
) {
  const stored = readStoredSeasonYear(surface, leagueId);
  if (stored == null || stored.year !== value) {
    return "";
  }
  return stored.announcement;
}

export function SeasonYearSelect({
  leagueId,
  years,
  value,
  surface = "standings",
}: SeasonYearSelectProps) {
  const router = useRouter();
  const announcement = useSyncExternalStore(
    (onStoreChange) => subscribeSeasonYear(surface, onStoreChange),
    () => getAnnouncementSnapshot(surface, leagueId, value),
    () => "",
  );

  useEffect(() => {
    const previous = readStoredSeasonYear(surface, leagueId);
    const nextAnnouncement =
      previous != null && previous.year !== value ? `Showing ${value}.` : "";
    sessionStorage.setItem(
      seasonYearStorageKey(surface, leagueId),
      JSON.stringify({ year: value, announcement: nextAnnouncement }),
    );
    window.dispatchEvent(new Event(storeEvent(surface)));
  }, [leagueId, surface, value]);

  return (
    <>
      <FormControl size="small" sx={{ minWidth: 112 }}>
        <Select
          value={value}
          onChange={(event) => {
            const nextYear = Number(event.target.value);
            if (!Number.isInteger(nextYear) || nextYear === value) {
              return;
            }
            router.push(`/leagues/${leagueId}/${surface}?seasonYear=${nextYear}`);
          }}
          inputProps={{ "aria-label": "Season" }}
          sx={{
            height: 48,
            borderRadius: "16px",
            bgcolor: "background.paper",
            "& .MuiOutlinedInput-notchedOutline": {
              borderWidth: "1px",
              borderColor: "background.overlay",
            },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: "background.overlay",
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderWidth: "1px",
              borderColor: "background.overlay",
            },
          }}
        >
          {years.map((year) => (
            <MenuItem key={year} value={year}>
              {year}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Typography component="span" role="status" aria-live="polite" sx={visuallyHiddenSx}>
        {announcement}
      </Typography>
    </>
  );
}
