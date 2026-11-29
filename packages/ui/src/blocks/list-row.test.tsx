import { describe, expect, it, jest } from "bun:test";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { ListRow, ListRowDisc } from "#registry/legion/blocks/list-row";
import { ListRowSkeleton } from "#registry/legion/blocks/list-row-skeleton";

const rowOf = (container: HTMLElement) => {
  const row = container.querySelector("[data-slot=list-row]");
  if (!(row instanceof HTMLElement)) throw new Error("no row");
  return row;
};

describe("ListRow", () => {
  it("is one 36 px line with its end at the right", () => {
    const { container } = render(<ListRow end={<span>3h</span>} title="One line" />);
    expect(rowOf(container).className).toContain("h-list-row-1");
    expect(rowOf(container).textContent).toBe("One line3h");
  });

  it("sits the inset in from its column, pads its ends to the gutter and highlights in the one shape", () => {
    const { container } = render(<ListRow leading={<span>o</span>} title="Row" />);
    const classes = rowOf(container).className.split(" ");
    for (const name of ["mx-inset", "px-row-pad", "rounded-md"]) {
      expect(classes).toContain(name);
    }
    // A full width beside the inset would push the row past its column's right edge.
    expect(classes).not.toContain("w-full");
    // The leading part's left edge reaches back over the row's padding, so the pointer there
    // still shows the selection box.
    const start = screen.getByText("o").parentElement?.parentElement?.className.split(" ") ?? [];
    expect(start).toEqual(expect.arrayContaining(["-ml-row-pad", "pl-row-pad"]));
  });

  it("is two 56 px lines, each with its own end", () => {
    const { container } = render(
      <ListRow
        description="Line two"
        descriptionEnd={<span>replied</span>}
        end={<time>3h</time>}
        title="Line one"
      />
    );
    expect(rowOf(container).className).toContain("h-list-row-2");
    expect(screen.getByText("Line one").parentElement?.contains(screen.getByText("3h"))).toBe(true);
    expect(screen.getByText("Line two").parentElement?.contains(screen.getByText("replied"))).toBe(
      true
    );
  });

  it("centres its trailing part on the row, outside the content and above its click area", () => {
    const { container } = render(
      <ListRow
        description="Line two"
        // biome-ignore lint/a11y/useAnchorContent: the row gives the link its content
        render={<a href="/row" />}
        title="Line one"
        trailing={<button type="button">Act</button>}
      />
    );
    const trailing = screen.getByRole("button", { name: "Act" }).parentElement;
    expect(trailing?.parentElement).toBe(rowOf(container));
    expect(trailing?.className.split(" ")).toEqual(
      expect.arrayContaining(["relative", "items-center", "shrink-0"])
    );
    expect(screen.getByRole("link").contains(trailing ?? null)).toBe(false);
  });

  it("takes its caller's marks, as an option too", () => {
    const { container } = render(
      <ListRow aria-selected data-highlighted="" data-selected="" role="option" title="Title" />
    );
    const row = screen.getByRole("option", { selected: true });
    expect(row).toBe(rowOf(container));
    expect(row.hasAttribute("data-highlighted")).toBe(true);
    expect(row.hasAttribute("data-selected")).toBe(true);
  });

  it("shows the box in the leading part's place near the left edge, and on each row of a selection", () => {
    const { container, rerender } = render(
      <ListRow
        leading={<span data-testid="avatar" />}
        select={<input aria-label="Select" type="checkbox" />}
        title="Title"
      />
    );
    const box = screen.getByRole("checkbox").parentElement;
    const avatar = screen.getByTestId("avatar").parentElement;
    expect(box?.parentElement).toBe(avatar?.parentElement ?? null);
    expect(box?.className).toContain("group-hover/list-row-start:visible");
    expect(avatar?.className).toContain("group-hover/list-row-start:invisible");
    expect(rowOf(container).hasAttribute("data-selecting")).toBe(false);
    rerender(
      <ListRow
        leading={<span data-testid="avatar" />}
        select={<input aria-label="Select" type="checkbox" />}
        selecting
        title="Title"
      />
    );
    expect(rowOf(container).hasAttribute("data-selecting")).toBe(true);
    expect(box?.className).toContain("group-data-selecting/list-row:visible");
  });

  it("shows the box while the focus is in the row", () => {
    const { container } = render(
      <ListRow
        leading={<span data-testid="avatar" />}
        render={<button type="button" />}
        select={<input aria-label="Select" type="checkbox" />}
        title="Title"
      />
    );
    const row = rowOf(container);
    expect(row.contains(document.activeElement)).toBe(false);
    act(() => screen.getByRole("button").focus());
    expect(row.contains(document.activeElement)).toBe(true);
    expect(screen.getByRole("checkbox").parentElement?.className).toContain(
      "group-focus-within/list-row:visible"
    );
    expect(screen.getByTestId("avatar").parentElement?.className).toContain(
      "group-focus-within/list-row:invisible"
    );
  });

  it("keeps the box's click and keys from the content it renders", () => {
    const onLink = jest.fn();
    render(
      <ListRow
        // biome-ignore lint/a11y/useAnchorContent: the row gives the link its content
        render={<a href="#x" />}
        select={<input aria-label="Select" type="checkbox" />}
        title="Title"
      />
    );
    const box = screen.getByRole("checkbox");
    const link = screen.getByRole("link");
    link.addEventListener("click", onLink);
    link.addEventListener("keydown", onLink);
    expect(link.contains(box)).toBe(false);
    fireEvent.click(box);
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.keyDown(box, { key: "x" });
    expect(onLink).not.toHaveBeenCalled();
    expect(window.location.hash).not.toBe("#x");
    expect(box.closest("[data-slot=list-row-select]")).not.toBeNull();
  });

  it("marks highlighted with bg-secondary, open and selected with bg-row-selected, and never with accent", () => {
    const { container } = render(<ListRow aria-current="true" highlighted title="Open" />);
    expect(rowOf(container).hasAttribute("data-highlighted")).toBe(true);
    const classes = rowOf(container).className.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining([
        // An open or selected row the keys also highlight keeps bg-row-selected.
        "data-highlighted:not-aria-[current]:not-data-selected:bg-secondary",
        "aria-[current]:bg-row-selected",
        "data-selected:bg-row-selected",
      ])
    );
    expect(classes.filter((name) => name.includes("accent"))).toEqual([]);
    // Without content that opens, the pointer does not highlight it.
    expect(classes.filter((name) => name.startsWith("hover:"))).toEqual([]);
  });

  it("highlights under the pointer when its content is a link or a button", () => {
    const { container } = render(<ListRow render={<button type="button" />} title="Opens" />);
    // An open or selected row under the pointer keeps bg-row-selected.
    expect(rowOf(container).className.split(" ")).toContain(
      "hover:not-aria-[current]:not-data-selected:bg-secondary"
    );
    expect(rowOf(container).hasAttribute("data-pointer-fill")).toBe(true);
  });

  it("fills from its list's highlight alone when the list passes one, so one row is filled (LR3)", () => {
    const { container } = render(
      <>
        <ListRow highlighted={false} render={<button type="button" />} title="Not it" />
        <ListRow highlighted render={<button type="button" />} title="It" />
      </>
    );
    const rows = [...container.querySelectorAll("[data-slot=list-row]")];
    for (const row of rows) {
      expect(row.className.split(" ").filter((name) => name.startsWith("hover:"))).toEqual([]);
      expect(row.hasAttribute("data-pointer-fill")).toBe(false);
    }
    expect(rows.map((row) => row.hasAttribute("data-highlighted"))).toEqual([false, true]);
  });

  it("gives its leading part one slot width, 16 px on one line and 36 px on two, its glyph at the start", () => {
    render(
      <>
        <ListRow leading={<span>one</span>} title="One line" />
        <ListRow description="Line two" leading={<span>two</span>} title="Two lines" />
      </>
    );
    const slot = (text: string) =>
      screen.getByText(text).parentElement?.parentElement?.className.split(" ") ?? [];
    expect(slot("one")).toEqual(expect.arrayContaining(["box-content", "w-4"]));
    expect(slot("two")).toEqual(expect.arrayContaining(["box-content", "w-9"]));
    // A 16 px glyph in the 36 px slot starts at the gutter, as the header's label does (GP2).
    for (const text of ["one", "two"]) {
      expect(slot(text)).toEqual(expect.arrayContaining(["justify-items-start"]));
      expect(slot(text)).not.toContain("place-items-center");
    }
  });

  it("draws a two-line row's glyph in a 36 px disc with the avatar's fill that fills the slot (LR2)", () => {
    render(
      <ListRow
        description="Line two"
        leading={
          <ListRowDisc>
            <svg aria-label="Glyph" />
          </ListRowDisc>
        }
        title="Two lines"
      />
    );
    const disc = screen.getByLabelText("Glyph").parentElement;
    expect(disc?.dataset.slot).toBe("list-row-disc");
    expect(disc?.className.split(" ")).toEqual(
      expect.arrayContaining(["size-9", "rounded-full", "bg-avatar"])
    );
  });

  it("renders its content as the element its caller gives", () => {
    const onOpen = jest.fn();
    render(<ListRow render={<button onClick={onOpen} type="button" />} title="Title" />);
    const content = screen.getByRole("button");
    expect(content.getAttribute("data-slot")).toBe("list-row-content");
    fireEvent.click(screen.getByText("Title"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("has a still skeleton form at the row's height, inset and padding, its leading box in the slot", () => {
    const { container } = render(
      <>
        <ListRowSkeleton />
        <ListRowSkeleton lines={2} />
      </>
    );
    const [one, two] = [...container.querySelectorAll("[data-slot=list-row-skeleton]")];
    for (const row of [one, two]) {
      expect(row?.className.split(" ")).toEqual(expect.arrayContaining(["mx-inset", "px-row-pad"]));
      expect(row?.getAttribute("aria-hidden")).toBe("true");
    }
    expect(one?.className).toContain("h-list-row-1");
    expect(two?.className).toContain("h-list-row-2");
    expect(one?.querySelector("[data-slot=skeleton]")?.className).toContain("size-4");
    expect(two?.querySelector("[data-slot=skeleton]")?.className).toContain("size-9");
    expect(container.innerHTML).not.toContain("animate-");
  });
});
