import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { RecordHeader, RecordHeaderSkeleton } from "#registry/legion/blocks/record-header";
import { HeaderStartContext } from "#registry/legion/lib/header-start";

const breadcrumb = (
  <nav aria-label="Breadcrumb">
    <a href="/machines">Machines</a>
  </nav>
);

const classes = (element: Element | null | undefined) => element?.className.split(" ") ?? [];

describe("RecordHeader", () => {
  it("with a breadcrumb, is a 44 px bar with a line under it, the breadcrumb then the end, then the h1", () => {
    const { container } = render(
      <RecordHeader
        breadcrumb={breadcrumb}
        end={<button type="button">More</button>}
        title="build-07"
      />
    );
    const header = container.querySelector("header");
    const bar = header?.firstElementChild;
    expect(classes(bar)).toEqual(expect.arrayContaining(["h-11", "border-b"]));
    expect(bar?.textContent).toBe("MachinesMore");
    expect(classes(screen.getByRole("button", { name: "More" }).parentElement)).toContain(
      "ml-auto"
    );
    const title = screen.getByRole("heading", { level: 1 });
    expect(bar?.contains(title)).toBe(false);
    expect(header?.lastElementChild?.contains(title)).toBe(true);
  });

  it("wraps a long title at 20 px and never truncates it", () => {
    render(
      <RecordHeader breadcrumb={breadcrumb} title="A name long enough to need a second line" />
    );
    const title = classes(screen.getByRole("heading", { level: 1 }));
    expect(title).toEqual(expect.arrayContaining(["text-xl", "wrap-anywhere", "min-w-0"]));
    expect(title).not.toContain("truncate");
  });

  it("draws the glyph before the title and outside its name", () => {
    render(
      <RecordHeader
        breadcrumb={breadcrumb}
        leading={<svg aria-label="Running" role="img" />}
        title="planner"
      />
    );
    const title = screen.getByRole("heading", { level: 1 });
    const glyph = screen.getByRole("img", { name: "Running" });
    expect(title.textContent).toBe("planner");
    expect(title.contains(glyph)).toBe(false);
    expect(glyph.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("puts the title on the body's measure, and with no title draws the bar alone", () => {
    const { container, rerender } = render(
      <RecordHeader breadcrumb={breadcrumb} title="build-07" />
    );
    const measure = screen.getByRole("heading", { level: 1 }).parentElement?.parentElement;
    expect(classes(measure)).toEqual(expect.arrayContaining(["mx-auto", "max-w-180"]));
    rerender(<RecordHeader breadcrumb={breadcrumb} />);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(container.querySelector("header")?.children).toHaveLength(1);
  });

  it("while the record loads, draws the bar and the title's place as still blocks, hidden from readers", () => {
    const { container } = render(<RecordHeaderSkeleton />);
    const skeleton = container.querySelector("[data-slot=record-header-skeleton]");
    const blocks = skeleton?.querySelectorAll("[data-slot=skeleton]") ?? [];
    expect(blocks).toHaveLength(2);
    for (const block of blocks) expect(block.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton?.textContent).toBe("");
    expect(classes(skeleton?.firstElementChild)).toEqual(expect.arrayContaining(["h-11"]));
  });

  it("starts its bar with the frame's control, loaded or loading, and keeps it readable", () => {
    const start = <button type="button">Show sidebar</button>;
    const { container } = render(
      <HeaderStartContext value={start}>
        <RecordHeader breadcrumb={breadcrumb} title="build-07" />
        <RecordHeaderSkeleton />
      </HeaderStartContext>
    );
    const bars = [
      container.querySelector("[data-slot=record-header]")?.firstElementChild,
      container.querySelector("[data-slot=record-header-skeleton]")?.firstElementChild,
    ];
    for (const bar of bars) {
      expect(bar?.firstElementChild?.textContent).toBe("Show sidebar");
    }
    expect(screen.getAllByRole("button", { name: "Show sidebar" })).toHaveLength(2);
  });
});
