// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import { SeasonYearSelect } from "./SeasonYearSelect";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

const theme = createAppTheme("Arial, sans-serif", "dark");

function renderSelect(value: number, years = [2026, 2024, 2023], leagueId = "lg-1") {
  return render(
    <ThemeProvider theme={theme}>
      <SeasonYearSelect leagueId={leagueId} years={years} value={value} />
    </ThemeProvider>,
  );
}

describe("SeasonYearSelect", () => {
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it("opens with Enter or Space and closes with Escape without changing the year", () => {
    renderSelect(2026);
    const select = screen.getByRole("combobox", { name: "Season" });
    select.focus();

    fireEvent.keyDown(select, { key: "Enter" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(push).not.toHaveBeenCalled();

    fireEvent.keyDown(select, { key: " " });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(push).not.toHaveBeenCalled();
  });

  it("moves through years with arrow keys", () => {
    renderSelect(2026);
    const select = screen.getByRole("combobox", { name: "Season" });
    select.focus();
    fireEvent.keyDown(select, { key: "ArrowDown" });

    const listbox = screen.getByRole("listbox");
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["2026", "2024", "2023"]);
    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByRole("option", { name: "2024" })).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("navigates Standings when a year is chosen", () => {
    renderSelect(2026);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    fireEvent.click(screen.getByRole("option", { name: "2024" }));

    expect(push).toHaveBeenCalledWith("/leagues/lg-1/standings?seasonYear=2024");
  });

  it("navigates History when a year is chosen on the History surface", () => {
    render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-1"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="history"
        />
      </ThemeProvider>,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    fireEvent.click(screen.getByRole("option", { name: "2024" }));

    expect(push).toHaveBeenCalledWith("/leagues/lg-1/history?seasonYear=2024");
  });

  it("navigates Results when a year is chosen on the Results surface", () => {
    render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-1"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="results"
        />
      </ThemeProvider>,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Season" }));
    fireEvent.click(screen.getByRole("option", { name: "2024" }));

    expect(push).toHaveBeenCalledWith("/leagues/lg-1/results?seasonYear=2024");
  });

  it("announces Showing {year}. when the year changes", () => {
    const { rerender } = renderSelect(2026, [2026, 2024, 2023], "lg-announce");
    expect(screen.getByRole("status").textContent).toBe("");

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect leagueId="lg-announce" years={[2026, 2024, 2023]} value={2024} />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
  });

  it("announces Showing {year}. when the History year changes", () => {
    const { rerender } = render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-history-announce"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="history"
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("");

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-history-announce"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="history"
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
  });

  it("announces Showing {year}. when the Results year changes", () => {
    const { rerender } = render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-announce"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="results"
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("");

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-announce"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="results"
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
  });

  it("does not announce on Standings after only the History year changed", () => {
    const { rerender, unmount } = render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-isolate"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="history"
        />
      </ThemeProvider>,
    );

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-isolate"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="history"
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
    unmount();

    render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect leagueId="lg-isolate" years={[2026, 2024, 2023]} value={2024} />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("does not announce on Standings after only the Results year changed", () => {
    const { rerender, unmount } = render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-isolate"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="results"
        />
      </ThemeProvider>,
    );

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-isolate"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="results"
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
    unmount();

    render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-isolate"
          years={[2026, 2024, 2023]}
          value={2024}
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("does not announce on History after only the Results year changed", () => {
    const { rerender, unmount } = render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-history-isolate"
          years={[2026, 2024, 2023]}
          value={2026}
          surface="results"
        />
      </ThemeProvider>,
    );

    rerender(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-history-isolate"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="results"
        />
      </ThemeProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Showing 2024.");
    unmount();

    render(
      <ThemeProvider theme={theme}>
        <SeasonYearSelect
          leagueId="lg-results-history-isolate"
          years={[2026, 2024, 2023]}
          value={2024}
          surface="history"
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("status").textContent).toBe("");
  });
});
