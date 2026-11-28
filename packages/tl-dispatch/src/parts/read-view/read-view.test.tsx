import { describe, expect, test } from "bun:test";
import { act } from "@testing-library/react";

import type { Read } from "@/data/read";
import { mount } from "../../../tests/mount";
import { ReadView } from "./read-view";

const FAILED: Read<readonly string[]> = {
  state: "error",
  error: new Error("down"),
  retrying: false,
  retry: () => undefined,
};
const LOADING: Read<readonly string[]> = { state: "loading" };
const READY: Read<readonly string[]> = { state: "ready", data: ["a"], refreshError: undefined };

/** Whether an element inside the view, between it and the view's root, has the class. */
function wrappedIn(element: Element, root: Element, name: string): boolean {
  for (
    let node = element.parentElement;
    node !== null && node !== root;
    node = node.parentElement
  ) {
    if (node.classList.contains(name)) return true;
  }
  return false;
}

function view(kind: "pane" | "section", read: Read<readonly string[]>) {
  return mount(
    <ReadView kind={kind} noun="the work" read={read}>
      {(rows) => <p data-testid="rows">{rows.join()}</p>}
    </ReadView>
  ).container;
}

function failure(kind: "pane" | "section") {
  const container = view(kind, FAILED);
  const alert = container.querySelector<HTMLElement>("[data-slot=alert]");
  if (alert === null) throw new Error("no failure");
  return { alert, container };
}

describe("ReadView", () => {
  test("a section's rows and skeleton are pulled out by the gutter, so their glyphs sit on the text's edge", async () => {
    const ready = view("section", READY);
    const rows = ready.querySelector("[data-testid=rows]");
    if (rows === null) throw new Error("no rows");
    expect(wrappedIn(rows, ready, "-mx-gutter")).toBe(true);
    const loading = view("section", LOADING);
    // The skeleton shows once the one wait is over (ES4).
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    const skeleton = loading.querySelector("[data-slot=skeleton]");
    if (skeleton === null) throw new Error("no skeleton");
    expect(wrappedIn(skeleton, loading, "-mx-gutter")).toBe(true);
  });

  test("a section's failure is the compact ReadFailure on the text's edge, not pulled out", () => {
    const { alert, container } = failure("section");
    expect(alert.textContent).toContain("Could not load the work.");
    expect(wrappedIn(alert, container, "-mx-gutter")).toBe(false);
    expect(wrappedIn(alert, container, "px-gutter")).toBe(false);
  });

  test("a pane part's failure takes the pane's own gutter and adds none", () => {
    const { alert, container } = failure("pane");
    expect(alert.textContent).toContain("Could not load the work.");
    expect(wrappedIn(alert, container, "px-gutter")).toBe(false);
    expect(wrappedIn(alert, container, "-mx-gutter")).toBe(false);
  });
});
