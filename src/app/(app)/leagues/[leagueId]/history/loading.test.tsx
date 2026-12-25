// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import HistoryLoading from "./loading";

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("HistoryLoading", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the loading main and skeleton without a Season control", () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <HistoryLoading />
      </ThemeProvider>,
    );

    const main = screen.getByRole("main", { name: "Loading pick history" });
    expect(main.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
    expect(screen.queryByRole("combobox", { name: "Season" })).toBeNull();
  });
});
