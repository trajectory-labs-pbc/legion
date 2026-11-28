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
  it("is one 44 px bar with a line under it: the breadcrumb, then the record's actions at the right, and no title", () => {
    const { container } = render(
      <RecordHeader breadcrumb={breadcrumb} end={<button type="button">More</button>} />
    );
    const header = container.querySelector("header");
    expect(classes(header)).toEqual(expect.arrayContaining(["h-11", "border-b"]));
    expect(header?.textContent).toBe("MachinesMore");
    expect(classes(screen.getByRole("button", { name: "More" }).parentElement)).toContain(
      "ml-auto"
    );
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("draws no end part when the record has no actions", () => {
    const { container } = render(<RecordHeader breadcrumb={breadcrumb} />);
    expect(container.querySelector("header")?.children).toHaveLength(1);
  });

  it("while the record loads, draws the bar and the title's place on the measure as still blocks, hidden from readers", () => {
    const { container } = render(<RecordHeaderSkeleton />);
    const skeleton = container.querySelector("[data-slot=record-header-skeleton]");
    const blocks = skeleton?.querySelectorAll("[data-slot=skeleton]") ?? [];
    expect(blocks).toHaveLength(2);
    for (const block of blocks) expect(block.getAttribute("aria-hidden")).toBe("true");
    expect(skeleton?.textContent).toBe("");
    expect(classes(skeleton?.firstElementChild)).toEqual(expect.arrayContaining(["h-11"]));
    expect(classes(skeleton?.lastElementChild?.firstElementChild)).toEqual(
      expect.arrayContaining(["mx-auto", "max-w-180"])
    );
  });

  it("starts its bar with the frame's control, loaded or loading, and keeps it readable", () => {
    const start = <button type="button">Show sidebar</button>;
    const { container } = render(
      <HeaderStartContext value={start}>
        <RecordHeader breadcrumb={breadcrumb} />
        <RecordHeaderSkeleton />
      </HeaderStartContext>
    );
    const bars = [
      container.querySelector("[data-slot=record-header]"),
      container.querySelector("[data-slot=record-header-skeleton]")?.firstElementChild,
    ];
    for (const bar of bars) {
      expect(bar?.firstElementChild?.textContent).toBe("Show sidebar");
    }
    expect(screen.getAllByRole("button", { name: "Show sidebar" })).toHaveLength(2);
  });
});
