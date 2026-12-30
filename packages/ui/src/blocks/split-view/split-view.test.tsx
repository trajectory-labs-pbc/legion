import { describe, expect, it, jest } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";

import { movedListWidth, SplitView, SplitViewDivider } from "./split-view";

function drawn(split: boolean, listWidth = 520, onListWidth = jest.fn(), onReset = jest.fn()) {
  const view = render(
    <SplitView listWidth={listWidth} split={split}>
      <div>List</div>
      {split ? (
        <SplitViewDivider
          aria-label="Resize"
          listWidth={listWidth}
          onListWidth={onListWidth}
          onReset={onReset}
        />
      ) : null}
      {split ? <div>Pane</div> : null}
    </SplitView>
  );
  const grid = view.container.querySelector<HTMLElement>("[data-slot=split-view]");
  if (grid === null) throw new Error("no split view");
  return { grid, onListWidth, onReset };
}

/** Gives `grid` a width, its divider the 1 px it draws, and the theme's least width of a pane. */
function widthOf(grid: HTMLElement, value: number) {
  Object.defineProperty(grid, "clientWidth", { configurable: true, value });
  Object.defineProperty(screen.getByRole("separator"), "offsetWidth", {
    configurable: true,
    value: 1,
  });
  grid.style.setProperty("--split-pane", "480px");
}

describe("SplitView", () => {
  it("gives the list its width to the nearest 8 px, held to 320 and 1440 px", () => {
    const { grid } = drawn(true, 643);
    expect(grid.classList.contains("split-list-640")).toBe(true);
    expect(drawn(true, 100).grid.classList.contains("split-list-320")).toBe(true);
    expect(drawn(true, 3000).grid.classList.contains("split-list-1440")).toBe(true);
  });

  it("is one column without a pane", () => {
    const { grid } = drawn(false);
    expect([...grid.classList].some((name) => name.startsWith("split-list-"))).toBe(false);
    expect(grid.classList.contains("grid-cols-[minmax(0,1fr)]")).toBe(true);
  });
});

describe("SplitViewDivider", () => {
  it("is a focusable splitter with the list's least width and its width in px", () => {
    drawn(true);
    const divider = screen.getByRole("separator", { name: "Resize" });
    expect(divider.tabIndex).toBe(0);
    expect(divider.getAttribute("aria-orientation")).toBe("vertical");
    expect(divider.getAttribute("aria-valuemin")).toBe("320");
    expect(divider.getAttribute("aria-valuenow")).toBe("520");
    expect(divider.getAttribute("aria-valuetext")).toBe("List 520 px wide");
  });

  it("asks for the width a drag reaches, held to what the view can draw", () => {
    const { grid, onListWidth } = drawn(true);
    // A list of 720 px would leave the pane 479 px beside the line.
    widthOf(grid, 1200);
    const divider = screen.getByRole("separator");
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onListWidth).not.toHaveBeenCalled();
    fireEvent.pointerDown(divider, { button: 0, clientX: 400, pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(true);
    fireEvent.pointerMove(divider, { clientX: 450, pointerId: 1 });
    expect(onListWidth).toHaveBeenLastCalledWith(568);
    fireEvent.pointerMove(divider, { clientX: 0, pointerId: 1 });
    expect(onListWidth).toHaveBeenLastCalledWith(320);
    fireEvent.pointerMove(divider, { clientX: 1100, pointerId: 1 });
    expect(onListWidth).toHaveBeenLastCalledWith(712);
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 2 });
    expect(onListWidth).toHaveBeenCalledTimes(3);
    fireEvent.lostPointerCapture(divider, { pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(false);
    fireEvent.pointerMove(divider, { clientX: 200, pointerId: 1 });
    expect(onListWidth).toHaveBeenCalledTimes(3);
  });

  it("starts no drag on a secondary press or with no width, and resets on a double-click", () => {
    const { grid, onListWidth, onReset } = drawn(true);
    const divider = screen.getByRole("separator");
    // A grid with no width yet starts no drag either.
    fireEvent.pointerDown(divider, { button: 0, clientX: 400, pointerId: 1 });
    expect(divider.hasAttribute("data-dragging")).toBe(false);
    widthOf(grid, 1200);
    fireEvent.pointerDown(divider, { button: 2, clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(divider, { clientX: 300, pointerId: 1 });
    expect(onListWidth).not.toHaveBeenCalled();
    fireEvent.doubleClick(divider);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("moves from the line as drawn where the kept width does not fit", () => {
    const { grid } = drawn(true, 900);
    widthOf(grid, 1100);
    expect(movedListWidth(screen.getByRole("separator"), 900, -24)).toBe(592);
  });
});
