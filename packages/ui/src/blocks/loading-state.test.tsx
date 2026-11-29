import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { LoadingState } from "#registry/legion/blocks/loading-state";

describe("LoadingState", () => {
  it("is a status named by its label, around its still placeholder", () => {
    render(
      <LoadingState label="Loading the list">
        <div data-testid="rows" />
      </LoadingState>
    );
    const status = screen.getByRole("status", { name: "Loading the list" });
    expect(status.hasAttribute("aria-busy")).toBe(false);
    expect(status.contains(screen.getByTestId("rows"))).toBe(true);
    expect(status.querySelector("[data-slot=spinner]")).toBeNull();
  });
});
