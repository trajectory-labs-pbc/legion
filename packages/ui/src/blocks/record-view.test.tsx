import { afterEach, describe, expect, it } from "bun:test";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { RecordView } from "#registry/legion/blocks/record-view";
import {
  recordBodyClass,
  recordPanelColumnClass,
  useRecordTitleOut,
} from "#registry/legion/lib/record-frame";

const browser = (window as unknown as { happyDOM: { setViewport(size: { width: number }): void } })
  .happyDOM;
const startWidth = window.innerWidth;
afterEach(() => browser.setViewport({ width: startWidth }));

/** A breadcrumb that names the record once its title is out of view, as the app's do. */
function Crumbs() {
  return <nav aria-label="Breadcrumb">Priorities{useRecordTitleOut() ? " › Ship" : ""}</nav>;
}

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
    browser.setViewport({ width: 1440 });
    const { container } = view(true);
    const panel = container.querySelector("[data-slot=record-view-panel]");
    expect(classes(panel)).toEqual(expect.arrayContaining(recordPanelColumnClass.split(" ")));
    expect(panel?.parentElement?.getAttribute("data-slot")).toBe("record-view");
    expect(classes(container.querySelector("[data-slot=record-view-body]"))).toEqual(
      expect.arrayContaining(recordBodyClass.split(" "))
    );
  });

  it("below 1024 px, makes the panel the text box's second block, a row of chips under the title", () => {
    browser.setViewport({ width: 800 });
    const { container } = render(
      <RecordView
        header={null}
        panel={<button type="button">Owner</button>}
        title="Ship the release"
      >
        <p>Text</p>
      </RecordView>
    );
    const text = container.querySelector("[data-slot=record-view-text]");
    expect([...(text?.children ?? [])].map((block) => block.getAttribute("data-slot"))).toEqual([
      "record-title",
      "record-view-panel",
      null,
    ]);
    expect(container.querySelectorAll("[data-slot=record-view-panel]")).toHaveLength(1);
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

  it("names the record in the header once the title has left the body, and not before", () => {
    const seen: { root: Element | null; target?: Element; tell?: (out: boolean) => void } = {
      root: null,
    };
    const real = window.IntersectionObserver;
    class Watch {
      constructor(
        tell: (entries: { isIntersecting: boolean }[]) => void,
        options: { root: Element | null }
      ) {
        seen.root = options.root;
        seen.tell = (out) => tell([{ isIntersecting: !out }]);
      }
      observe(target: Element) {
        seen.target = target;
      }
      disconnect() {}
    }
    Object.assign(window, { IntersectionObserver: Watch });
    try {
      const { container } = render(
        <RecordView header={<Crumbs />} title="Ship the release">
          <p>Text</p>
        </RecordView>
      );
      const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(crumbs.textContent).toBe("Priorities");
      expect(seen.root).toBe(container.querySelector("[data-slot=record-view-body]"));
      expect(seen.target?.getAttribute("data-slot")).toBe("record-title");
      act(() => seen.tell?.(true));
      expect(crumbs.textContent).toBe("Priorities › Ship");
      act(() => seen.tell?.(false));
      expect(crumbs.textContent).toBe("Priorities");
    } finally {
      Object.assign(window, { IntersectionObserver: real });
    }
  });

  it("names the record in the header from the start outside a record view, as a conversation does", () => {
    render(<Crumbs />);
    expect(screen.getByRole("navigation", { name: "Breadcrumb" }).textContent).toBe(
      "Priorities › Ship"
    );
  });

  it("draws no panel column while the page hides the panel", () => {
    const { container } = view(false);
    expect(container.querySelector("[data-slot=record-view-panel]")).toBeNull();
    const body = container.querySelector("[data-slot=record-view-body]");
    expect(body?.contains(screen.getByRole("link", { name: "Body link" }))).toBe(true);
  });
});
