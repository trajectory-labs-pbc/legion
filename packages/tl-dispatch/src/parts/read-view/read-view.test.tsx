import { describe, expect, test } from "bun:test";

import type { Read } from "@/data/read";
import { mount } from "../../../tests/mount";
import { ReadView } from "./read-view";

const FAILED: Read<readonly string[]> = {
  state: "error",
  error: new Error("down"),
  retrying: false,
  retry: () => undefined,
};

/** The failure a read view draws, and whether something inside the view moves it onto the gutter. */
function failure(kind: "pane" | "section") {
  const { container } = mount(
    <ReadView kind={kind} noun="the work" read={FAILED}>
      {(rows) => rows.join()}
    </ReadView>
  );
  const alert = container.querySelector<HTMLElement>("[data-slot=alert]");
  if (alert === null) throw new Error("no failure");
  let onGutter = false;
  for (
    let node = alert.parentElement;
    node !== null && node !== container;
    node = node.parentElement
  ) {
    if (node.classList.contains("px-gutter")) onGutter = true;
  }
  return { alert, onGutter };
}

describe("ReadView", () => {
  test("a section's failure is the compact ReadFailure on the gutter, inside its full-width block", () => {
    const { alert, onGutter } = failure("section");
    expect(alert.textContent).toContain("Could not load the work.");
    expect(onGutter).toBe(true);
  });

  test("a pane part's failure takes the pane's own gutter and adds none", () => {
    const { alert, onGutter } = failure("pane");
    expect(alert.textContent).toContain("Could not load the work.");
    expect(onGutter).toBe(false);
  });
});
