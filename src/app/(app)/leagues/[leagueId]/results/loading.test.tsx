// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import ResultsLoading from "./loading";

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("ResultsLoading", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the loading main and skeleton without a Season control", () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <ResultsLoading />
      </ThemeProvider>,
    );

    const main = screen.getByRole("main", { name: "Loading league results" });
    expect(main.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
    expect(screen.queryByRole("combobox", { name: "Season" })).toBeNull();
  });
});
