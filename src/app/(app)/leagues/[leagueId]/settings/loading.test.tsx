// @vitest-environment jsdom
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createAppTheme } from "@/theme/create-app-theme";

import LeagueSettingsLoading from "./loading";

const theme = createAppTheme("Arial, sans-serif", "dark");

describe("LeagueSettingsLoading", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the loading main and skeleton", () => {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <LeagueSettingsLoading />
      </ThemeProvider>,
    );

    const main = screen.getByRole("main", { name: "Loading league settings" });
    expect(main.getAttribute("aria-busy")).toBe("true");
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
  });
});
