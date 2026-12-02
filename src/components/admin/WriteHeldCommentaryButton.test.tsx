// @vitest-environment jsdom
import { ThemeProvider, createTheme } from "@mui/material";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WriteHeldCommentaryButton } from "./WriteHeldCommentaryButton";

const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const theme = createTheme({ palette: { mode: "dark" } });

function renderButton() {
  return render(
    <ThemeProvider theme={theme}>
      <WriteHeldCommentaryButton leagueId="league-1" commentaryDebug />
    </ThemeProvider>,
  );
}

describe("WriteHeldCommentaryButton", () => {
  afterEach(() => {
    cleanup();
    refresh.mockClear();
    vi.unstubAllGlobals();
  });

  it("hides the control when the hold is off", () => {
    render(
      <ThemeProvider theme={theme}>
        <WriteHeldCommentaryButton leagueId="league-1" commentaryDebug={false} />
      </ThemeProvider>,
    );
    expect(screen.queryByRole("button", { name: "Write the held note" })).toBeNull();
  });

  it("writes the note and refreshes without a digest send", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("/api/leagues/league-1/commentary-run");
      expect(init?.method).toBe("POST");
      return {
        ok: true,
        json: async () => ({ status: "COMPLETED", sentences: ["A line."] }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Write the held note" }));

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
