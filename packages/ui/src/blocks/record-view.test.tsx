import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { RecordView } from "#registry/legion/blocks/record-view";

const classes = (element: Element | null | undefined) => element?.className.split(" ") ?? [];

function view(panel: boolean) {
  return render(
    <RecordView
      header={<button type="button">Header action</button>}
      panel={panel ? <button type="button">Owner</button> : undefined}
    >
      <a href="/body">Body link</a>
    </RecordView>
  );
}

describe("RecordView", () => {
  it("orders the header, the panel, then the body, so Tab reaches the panel before the body", async () => {
    view(true);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Header action" }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Owner" }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "Body link" }));
  });

  it("from 1024 px, runs the panel 280 px wide at the right from the header's top to the bottom", () => {
    const { container } = view(true);
    expect(classes(container.querySelector("[data-slot=record-view-panel]"))).toEqual(
      expect.arrayContaining([
        "lg:col-start-2",
        "lg:row-start-1",
        "lg:row-span-2",
        "lg:w-70",
        "lg:border-l",
        "lg:overflow-y-auto",
      ])
    );
    expect(classes(container.querySelector("[data-slot=record-view-body]"))).toEqual(
      expect.arrayContaining(["lg:col-start-1", "lg:row-start-2"])
    );
  });

  it("below 1024 px, puts the panel between the header and the body, with a line and a 12 px gap under it", () => {
    const { container } = view(true);
    expect(classes(container.querySelector("[data-slot=record-view-panel]"))).toEqual(
      expect.arrayContaining(["row-start-2", "max-lg:border-b", "max-lg:mb-3"])
    );
    expect(classes(container.querySelector("[data-slot=record-view-body]"))).toContain(
      "row-start-3"
    );
  });

  it("scrolls the body on its own", () => {
    const { container } = view(true);
    expect(classes(container.querySelector("[data-slot=record-view-body]"))).toEqual(
      expect.arrayContaining(["min-h-0", "overflow-y-auto"])
    );
  });

  it("holds the body in the one text box, each block 720 px at most and centred, the title its first block", () => {
    const { container } = render(
      <RecordView aside={<nav aria-label="Outline" />} header={null} title="Ship the release">
        <p>Text</p>
      </RecordView>
    );
    const text = container.querySelector("[data-slot=record-view-text]");
    expect(classes(text)).toEqual(expect.arrayContaining(["*:max-w-180", "*:mx-auto"]));
    const title = screen.getByRole("heading", { level: 1 });
    expect(title.textContent).toBe("Ship the release");
    expect(text?.firstElementChild?.contains(title)).toBe(true);
    expect(text?.children).toHaveLength(2);
    expect(text?.nextElementSibling).toBe(screen.getByRole("navigation", { name: "Outline" }));
  });

  it("scrolls the title with the text, under the bar that alone stays", () => {
    const { container } = render(
      <RecordView header={<header>Bar</header>} title="Ship the release">
        <p>Text</p>
      </RecordView>
    );
    const body = container.querySelector("[data-slot=record-view-body]");
    expect(body?.contains(screen.getByRole("heading", { level: 1 }))).toBe(true);
    expect(classes(body)).toContain("overflow-y-auto");
  });

  it("wraps a long title at 20 px and draws the glyph before it, outside its name", () => {
    render(
      <RecordView
        header={null}
        leading={<svg aria-label="Running" role="img" />}
        title="A name long enough to need a second line"
      >
        <p>Text</p>
      </RecordView>
    );
    const title = screen.getByRole("heading", { level: 1 });
    expect(classes(title)).toEqual(expect.arrayContaining(["text-xl", "wrap-anywhere", "min-w-0"]));
    expect(classes(title)).not.toContain("truncate");
    const glyph = screen.getByRole("img", { name: "Running" });
    expect(title.contains(glyph)).toBe(false);
    expect(glyph.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws no panel column while the page hides the panel", () => {
    const { container } = view(false);
    expect(container.querySelector("[data-slot=record-view-panel]")).toBeNull();
    const body = container.querySelector("[data-slot=record-view-body]");
    expect(body?.contains(screen.getByRole("link", { name: "Body link" }))).toBe(true);
  });
});
