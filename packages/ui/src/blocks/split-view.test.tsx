import { describe, expect, it, jest } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";

import { SplitView, SplitViewDivider } from "#registry/legion/blocks/split-view";

function drawn(split: boolean, onShare = jest.fn(), onReset = jest.fn()) {
  const view = render(
    <SplitView share={0.6} split={split}>
      <div>List</div>
      {split ? (
        <SplitViewDivider aria-label="Resize" onReset={onReset} onShare={onShare} share={0.6} />
      ) : null}
      {split ? <div>Pane</div> : null}
    </SplitView>
  );
  const grid = view.container.querySelector<HTMLElement>("[data-slot=split-view]");
  if (grid === null) throw new Error("no split view");
  return { grid, onShare, onReset };
}

describe("SplitView", () => {
  it("gives the pane its share as a whole percent, held to 30 % and 80 %", () => {
    const { grid } = drawn(true);
    expect(grid.classList.contains("split-pane-60")).toBe(true);
    const { rerender } = render(<SplitView share={0.95} split />);
    const wide = document.querySelectorAll<HTMLElement>("[data-slot=split-view]")[1];
    expect(wide?.classList.contains("split-pane-80")).toBe(true);
    rerender(<SplitView share={0.1} split />);
    expect(wide?.classList.contains("split-pane-30")).toBe(true);
  });

  it("is one column without a pane", () => {
    const { grid } = drawn(false);
    expect([...grid.classList].some((name) => name.startsWith("split-pane-"))).toBe(false);
    expect(grid.classList.contains("grid-cols-[minmax(0,1fr)]")).toBe(true);
  });
});

describe("SplitViewDivider", () => {
  it("is a focusable splitter with its bounds and its share in percent", () => {
    drawn(true);
    const divider = screen.getByRole("separator", { name: "Resize" });
    expect(divider.tabIndex).toBe(0);
    expect(divider.getAttribute("aria-orientation")).toBe("vertical");
    expect(divider.getAttribute("aria-valuemin")).toBe("30");
    expect(divider.getAttribute("aria-valuemax")).toBe("80");
    expect(divider.getAttribute("aria-valuenow")).toBe("60");
  });

  it("asks for the share a drag reaches: left widens the pane", () => {
    const { grid, onShare } = drawn(true);
    Object.defineProperty(grid, "clientWidth", { value: 1000 });
    const divider = screen.getByRole("separator");
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onShare).not.toHaveBeenCalled();
    fireEvent.pointerDown(divider, { button: 0, clientX: 400, pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(true);
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onShare).toHaveBeenLastCalledWith(0.7);
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 2 });
    expect(onShare).toHaveBeenCalledTimes(1);
    fireEvent.lostPointerCapture(divider, { pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(false);
    fireEvent.pointerMove(divider, { clientX: 200, pointerId: 1 });
    expect(onShare).toHaveBeenCalledTimes(1);
  });

  it("starts no drag on a secondary press or with no width, and resets on a double-click", () => {
    const { grid, onShare, onReset } = drawn(true);
    const divider = screen.getByRole("separator");
    // A grid with no width yet starts no drag either.
    fireEvent.pointerDown(divider, { button: 0, clientX: 400, pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(false);
    Object.defineProperty(grid, "clientWidth", { value: 1000 });
    fireEvent.pointerDown(divider, { button: 2, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onShare).not.toHaveBeenCalled();
    fireEvent.doubleClick(divider);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
