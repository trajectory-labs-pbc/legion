import type { RefObject } from "react";

import type { ListPane, ListPaneKeys } from "./list";

/** The selection a page keeps by its own rules: the selected row, and the moves on it. */
export interface SelectionCore {
  /** The selected row's id, or undefined while none is. */
  selectedId: string | undefined;
  /** The reader's pick of a row: beside the list, or in its place. */
  open: (id: string) => void;
  /** Brings the list back from the row read in its place. */
  close: () => void;
  /** Selects the row `delta` rows from the selected one. */
  step: (delta: 1 | -1) => void;
  /** Whether a row is `delta` rows from the selected one. */
  canStep: (delta: 1 | -1) => boolean;
  /** The list's element of the selected row; null while the list draws none. */
  selectedRow: () => HTMLElement | null;
}

/** Where the page draws the selected row, and how the pane's parts are found. */
export interface PaneParts {
  /** The pane, beside the list or in its place. */
  paneRef: RefObject<HTMLElement | null>;
  /** Whether the pane fits beside the list (from 1024 px). */
  paneShown: boolean;
  /** Whether a row is read in the pane. */
  reading: boolean;
  /** The pane's scroller. */
  scrollerSelector: string;
  /** The link `o` follows, the page of the row the pane shows. */
  openLinkSelector: string;
}

/** Where the list's page draws the row read: no row, beside the list, or in its place. */
export type ListLayout = "list" | "beside" | "in-place";

/** What the list adds to a page's selection. */
export interface ListSelection {
  /** Selects the row `delta` rows from the selected one. */
  step: (delta: 1 | -1) => void;
  /** Escape in the list's place: from a text box or a control of the row, the focus goes to
   *  its scroller, as upstream's view does; from there, or from its head, the list comes back. */
  leave: () => void;
  /** The pane's scroller; null while the pane draws no row. */
  scroller: () => HTMLElement | null;
  layout: ListLayout;
  /** What the list's keys move and open, while a pane shows beside it or in its place. */
  listPane: ListPane | undefined;
}

/** A pane beside the list or in its place, and the list's keys over it. */
function listPaneOf(
  layout: ListLayout,
  paneShown: boolean,
  keys: ListPaneKeys,
  leave: () => void
): ListPane | undefined {
  if (layout === "in-place") return { ...keys, kind: "in-place", close: leave };
  // Beside the list, the list drives the pane even before it shows a row.
  return paneShown ? { ...keys, kind: "beside" } : undefined;
}

/**
 * The list's side of a page's selection: the pane's layout and the keys the list gives it. In the
 * list's place a step starts the next row at its top, as upstream's view does, since its scroller
 * outlives the row.
 */
export function listSelection(core: SelectionCore, parts: PaneParts): ListSelection {
  const { paneRef, paneShown, reading } = parts;
  const find = (selector: string) => () =>
    paneRef.current?.querySelector<HTMLElement>(selector) ?? null;
  const scroller = find(parts.scrollerSelector);
  const step = (delta: 1 | -1) => {
    const box = paneShown ? null : scroller();
    if (box !== null) box.scrollTop = 0;
    core.step(delta);
  };
  const leave = () => {
    const box = scroller();
    const active = document.activeElement;
    if (box !== null && active !== null && active !== box && box.contains(active)) box.focus();
    else core.close();
  };
  const layout: ListLayout = !reading ? "list" : paneShown ? "beside" : "in-place";
  const keys: ListPaneKeys = {
    step,
    canStep: core.canStep,
    selectedRow: core.selectedRow,
    region: paneRef,
    openLink: find(parts.openLinkSelector),
    scroller,
  };
  return {
    step,
    leave,
    scroller,
    layout,
    listPane: listPaneOf(layout, paneShown, keys, leave),
  };
}
