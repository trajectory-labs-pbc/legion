import { describe, expect, it, jest } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";

import { SplitView, SplitViewDivider } from "#registry/legion/blocks/split-view";

function drawn(split: boolean, onShare = jest.fn(), onReset = jest.fn()) {
  const view = render(
    <SplitView share={0.6} split={split}>
      <div>List</div>
      {split ? (
        <SplitViewDivider
          aria-label="Resize"
          max={0.8}
          min={0.3}
          onReset={onReset}
          onShare={onShare}
          share={0.6}
        />
      ) : null}
      {split ? <div>Pane</div> : null}
    </SplitView>
  );
  const grid = view.container.querySelector<HTMLElement>("[data-slot=split-view]");
  if (grid === null) throw new Error("no split view");
  return { grid, onShare, onReset };
}

describe("SplitView", () => {
  it("gives the pane its share, and the list its floor", () => {
    const { grid } = drawn(true);
    expect(grid.style.gridTemplateColumns).toBe(
      "minmax(var(--spacing-split-list), 0.4fr) auto minmax(0, 0.6fr)"
    );
  });

  it("is one column without a pane", () => {
    expect(drawn(false).grid.style.gridTemplateColumns).toBe("minmax(0, 1fr)");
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

  it("starts no drag on a secondary press, and resets on a double-click", () => {
    const { grid, onShare, onReset } = drawn(true);
    Object.defineProperty(grid, "clientWidth", { value: 1000 });
    const divider = screen.getByRole("separator");
    fireEvent.pointerDown(divider, { button: 2, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onShare).not.toHaveBeenCalled();
    fireEvent.doubleClick(divider);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
