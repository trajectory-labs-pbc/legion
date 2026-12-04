import { afterEach, describe, expect, test } from "bun:test";

import { type ListSelection, listSelection, type SelectionCore } from "./selection";

/** The pane's keys of a selection, beside the list or in its place. */
function paneKeys(selection: ListSelection) {
  if (selection.listPane === undefined) throw new Error("no pane");
  return selection.listPane;
}

/** Escape in the list's place, which only a pane in the list's place has. */
function escapeInPlace(selection: ListSelection) {
  const pane = paneKeys(selection);
  if (pane.kind !== "in-place") throw new Error("not in place");
  pane.close();
}

/** A pane with a scroller and an open link, and a core that records its moves. */
function setup() {
  const pane = document.createElement("section");
  pane.innerHTML = '<div data-scroller tabindex="-1"><input /></div><a data-open href="/x">x</a>';
  document.body.append(pane);
  const moves: string[] = [];
  const core: SelectionCore = {
    close: () => moves.push("close"),
    step: (delta) => moves.push(`step ${delta}`),
    canStep: () => true,
    selectedRow: () => null,
  };
  const parts = {
    paneRef: { current: pane },
    scrollerSelector: "[data-scroller]",
    openLinkSelector: "[data-open]",
  };
  const scroller = pane.querySelector<HTMLElement>("[data-scroller]");
  if (scroller === null) throw new Error("no scroller");
  return { pane, moves, core, parts, scroller };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("listSelection", () => {
  test("with no row read, the list's keys drive a pane beside it, and none below 1024 px", () => {
    const { core, parts } = setup();
    const wide = listSelection(core, { ...parts, paneShown: true, reading: false });
    expect(wide.layout).toBe("list");
    expect(wide.listPane?.kind).toBe("beside");
    const narrow = listSelection(core, { ...parts, paneShown: false, reading: false });
    expect(narrow.listPane).toBeUndefined();
  });

  test("a row read from 1024 px is beside the list", () => {
    const { core, parts } = setup();
    const selection = listSelection(core, { ...parts, paneShown: true, reading: true });
    expect(selection.layout).toBe("beside");
    expect(selection.listPane?.kind).toBe("beside");
  });

  test("a row read below 1024 px is in the list's place, and Escape there brings the list back", () => {
    const { core, parts, moves } = setup();
    const selection = listSelection(core, { ...parts, paneShown: false, reading: true });
    expect(selection.layout).toBe("in-place");
    escapeInPlace(selection);
    expect(moves).toEqual(["close"]);
  });

  test("Escape from a control of the row read in place moves the focus to its scroller", () => {
    const { core, parts, moves, scroller } = setup();
    scroller.querySelector("input")?.focus();
    escapeInPlace(listSelection(core, { ...parts, paneShown: false, reading: true }));
    expect(document.activeElement).toBe(scroller);
    expect(moves).toEqual([]);
  });

  test("a step in the list's place starts the next row at its top; beside the list it does not", () => {
    const { core, parts, moves, scroller } = setup();
    scroller.scrollTop = 40;
    paneKeys(listSelection(core, { ...parts, paneShown: true, reading: true })).step(1);
    expect(scroller.scrollTop).toBe(40);
    paneKeys(listSelection(core, { ...parts, paneShown: false, reading: true })).step(-1);
    expect(scroller.scrollTop).toBe(0);
    expect(moves).toEqual(["step 1", "step -1"]);
  });

  test("the pane's keys find its scroller and its open link", () => {
    const { core, parts, pane, scroller } = setup();
    const keys = paneKeys(listSelection(core, { ...parts, paneShown: true, reading: true }));
    expect(keys.scroller()).toBe(scroller);
    expect(keys.openLink()).toBe(pane.querySelector<HTMLElement>("[data-open]"));
    expect(keys.region.current).toBe(pane);
  });
});
