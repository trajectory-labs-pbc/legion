import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { GroupHeader } from "#registry/legion/blocks/group-header";

const noop = () => {};

describe("GroupHeader", () => {
  it("is one 36 px line on the muted step: glyph, name, count, then the end", () => {
    const { container } = render(
      <GroupHeader
        count={4}
        end={<button type="button">Add</button>}
        glyph={<svg data-testid="glyph" />}
        onOpenChange={noop}
        open
        title="Needs you"
      />
    );
    const header = container.querySelector("[data-slot=group-header]");
    expect(header?.className).toContain("h-list-row-1");
    expect(header?.textContent).toBe("Needs you4Add");
    expect(
      screen.getByRole("button", { name: "Needs you 4" }).contains(screen.getByTestId("glyph"))
    ).toBe(true);
    // The name says what the glyph shows: a reader hears it once.
    expect(screen.getByTestId("glyph").parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("says whether its group is open, and asks for the other state on a click", async () => {
    const onOpenChange = mock((_open: boolean) => {});
    const { rerender } = render(<GroupHeader onOpenChange={onOpenChange} open title="Later" />);
    const fold = screen.getByRole("button", { name: "Later" });
    expect(fold.getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(fold);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    rerender(<GroupHeader onOpenChange={onOpenChange} open={false} title="Later" />);
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(fold);
    expect(onOpenChange.mock.calls).toEqual([[false], [true]]);
  });

  it("draws no count at zero and no wrapper for an empty slot", () => {
    const { container } = render(
      <GroupHeader count={0} end={null} glyph={false} onOpenChange={noop} open title="Low" />
    );
    expect(container.querySelector("[data-slot=group-header]")?.children).toHaveLength(1);
    expect(screen.getByRole("button").textContent).toBe("Low");
  });
});
