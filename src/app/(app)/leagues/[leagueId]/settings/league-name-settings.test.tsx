// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import { DeleteLeagueDialog } from "./delete-league-dialog";
import { LeagueNameSettings } from "./league-name-settings";

const refresh = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, replace: vi.fn(), push: vi.fn() }),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");
const LEAGUE_ID = "lg-1";
const CURRENT_NAME = "Sunday League";

function stubViewport(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const max = /max-width:\s*([\d.]+)px/.exec(query);
    const min = /min-width:\s*([\d.]+)px/.exec(query);
    const matches = max ? width <= Number(max[1]) : min ? width >= Number(min[1]) : false;
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    };
  });
}

function renderEditor() {
  return render(
    <ThemeProvider theme={theme}>
      <LeagueNameSettings leagueId={LEAGUE_ID} leagueName={CURRENT_NAME} />
      <DeleteLeagueDialog leagueId={LEAGUE_ID} leagueName={CURRENT_NAME} />
    </ThemeProvider>,
  );
}

describe("LeagueNameSettings", () => {
  afterEach(() => {
    cleanup();
    refresh.mockClear();
    vi.unstubAllGlobals();
  });

  it("shows the stored name and an Edit league name control of at least 44px", () => {
    stubViewport(1024);
    renderEditor();

    expect(screen.getByText(CURRENT_NAME)).toBeTruthy();
    const edit = screen.getByRole("button", { name: "Edit league name" });
    const style = getComputedStyle(edit);
    expect(Number.parseFloat(style.minWidth)).toBeGreaterThanOrEqual(44);
    expect(Number.parseFloat(style.minHeight)).toBeGreaterThanOrEqual(44);
  });

  it("opens one dialog with the current name, moves focus in, and Save is the emerald primary button", () => {
    stubViewport(1024);
    renderEditor();

    const edit = screen.getByRole("button", { name: "Edit league name" });
    fireEvent.click(edit);

    const dialogs = screen.getAllByRole("dialog");
    expect(dialogs).toHaveLength(1);
    const dialog = screen.getByRole("dialog", { name: "Edit league name" });
    const field = within(dialog).getByRole("textbox", { name: "League name" });
    expect(field).toHaveProperty("value", CURRENT_NAME);
    expect(dialog.contains(document.activeElement)).toBe(true);

    const save = within(dialog).getByRole("button", { name: "Save" });
    expect(save.className).toContain("MuiButton-contained");
    expect(save.className).toContain("MuiButton-colorPrimary");
    expect(screen.queryByRole("dialog", { name: "Delete league permanently?" })).toBeNull();
  });

  it("closes on Escape without saving and returns focus to the edit icon", async () => {
    stubViewport(1024);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderEditor();

    const edit = screen.getByRole("button", { name: "Edit league name" });
    edit.focus();
    fireEvent.click(edit);
    const dialog = screen.getByRole("dialog", { name: "Edit league name" });
    fireEvent.keyDown(dialog, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.activeElement).toBe(edit);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText(CURRENT_NAME)).toBeTruthy();
  });

  it("saves a new unique name with Enter, closes the dialog, and refreshes", async () => {
    stubViewport(1024);
    const fetchMock = vi.fn(async () => ({
      status: 200,
      ok: true,
      json: async () => ({ name: "Monday League" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    const dialog = screen.getByRole("dialog", { name: "Edit league name" });
    const field = within(dialog).getByRole("textbox", { name: "League name" });
    fireEvent.change(field, { target: { value: "Monday League" } });
    fireEvent.keyDown(field, { key: "Enter" });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(`/api/leagues/${LEAGUE_ID}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Monday League" }),
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByText("Monday League")).toBeTruthy();
  });

  it("keeps a blank name in the field and shows Enter a league name.", async () => {
    stubViewport(1024);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    const dialog = screen.getByRole("dialog", { name: "Edit league name" });
    const field = within(dialog).getByRole("textbox", { name: "League name" });
    fireEvent.change(field, { target: { value: "   " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findByText("Enter a league name.")).toBeTruthy();
    expect(field).toHaveProperty("value", "   ");
    expect(screen.getByRole("dialog", { name: "Edit league name" })).toBeTruthy();
    expect(screen.getByText(CURRENT_NAME)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a taken name in the field and shows Another league already has this name.", async () => {
    stubViewport(1024);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        status: 409,
        ok: false,
        json: async () => ({
          error: {
            code: "DUPLICATE_LEAGUE_NAME",
            message: "Another league already has this name.",
          },
        }),
      })),
    );
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    const dialog = screen.getByRole("dialog", { name: "Edit league name" });
    const field = within(dialog).getByRole("textbox", { name: "League name" });
    fireEvent.change(field, { target: { value: "Taken League" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findByText("Another league already has this name.")).toBeTruthy();
    expect(field).toHaveProperty("value", "Taken League");
    expect(screen.getByRole("dialog", { name: "Edit league name" })).toBeTruthy();
    expect(screen.getByText(CURRENT_NAME)).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not stack the name dialog on permanent delete", async () => {
    stubViewport(1024);
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "Delete league" }));
    expect(screen.getByRole("dialog", { name: "Delete league permanently?" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Edit league name" })).toBeNull();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    expect(screen.getByRole("dialog", { name: "Edit league name" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Delete league permanently?" })).toBeNull();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("is full-screen below 768px and centered from 768px up", () => {
    stubViewport(767);
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    expect(screen.getByRole("dialog", { name: "Edit league name" }).className).toContain(
      "MuiDialog-paperFullScreen",
    );

    cleanup();
    stubViewport(768);
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Edit league name" }));
    expect(screen.getByRole("dialog", { name: "Edit league name" }).className).not.toContain(
      "MuiDialog-paperFullScreen",
    );
  });
});
