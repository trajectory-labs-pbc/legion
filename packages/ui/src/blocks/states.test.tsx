import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { EmptyState, ErrorState } from "#registry/legion/blocks/states";

describe("EmptyState", () => {
  it("shows a muted icon, a one-line title, one sentence and its one action, across the width", () => {
    const { container } = render(
      <EmptyState
        action={<button type="button">Clear filters</button>}
        description="No row matches the filters that you chose."
        icon={<svg data-testid="icon" />}
        title="Nothing matches this filter"
      />
    );
    const state = container.querySelector("[data-slot=empty-state]");
    expect(state?.className).toContain("w-full");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Nothing matches this filter"
    );
    expect(screen.getByRole("heading").className).toContain("truncate");
    expect(screen.getByText("No row matches the filters that you chose.").tagName).toBe("P");
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeTruthy();
    const icon = screen.getByTestId("icon").parentElement;
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    expect(icon?.className).toContain("[&>svg]:size-8");
    expect(icon?.className).toContain("text-muted-foreground");
    expect(state?.getAttribute("role")).toBeNull();
  });

  it.each([
    undefined,
    false,
  ])("draws no icon and no action, nor their wrappers, for %p", (empty) => {
    const { container } = render(
      <EmptyState action={empty} description="Nothing here." icon={empty} title="Nothing" />
    );
    expect(container.querySelector("[aria-hidden]")).toBeNull();
    expect(container.querySelector("[data-slot=empty-state] > div")).toBeNull();
  });
});

describe("ErrorState", () => {
  it("is announced as an alert, with its retry", () => {
    render(
      <ErrorState
        action={<button type="button">Retry</button>}
        description="The list did not load."
        title="Something went wrong"
      />
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Something went wrong");
    expect(alert.contains(screen.getByRole("button", { name: "Retry" }))).toBe(true);
  });
});
