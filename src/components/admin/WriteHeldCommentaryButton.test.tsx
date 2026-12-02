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

  it("shows the alert and does not refresh when the write is rejected", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: { message: "No active week for the note" } }),
      })),
    );

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Write the held note" }));

    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "No active week for the note",
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the stop reason when the response is ok but the note was not stored", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ status: "STOPPED", stopReason: "gateway down" }),
      })),
    );

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Write the held note" }));

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "gateway down");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows a request failure when fetch throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network");
      }),
    );

    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Write the held note" }));

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Request failed");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("posts once when the button is clicked twice before it disables", async () => {
    let resolveFetch: (value: { ok: boolean; json: () => Promise<unknown> }) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<{ ok: boolean; json: () => Promise<unknown> }>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    renderButton();
    const button = screen.getByRole("button", { name: "Write the held note" });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(fetchMock).toHaveBeenCalledOnce();
    resolveFetch({
      ok: true,
      json: async () => ({ status: "COMPLETED", sentences: ["A line."] }),
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
  });
});
