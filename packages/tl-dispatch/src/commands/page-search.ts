import { type RefObject, useEffect } from "react";

// How `/` reaches the search box of the page in front; none where the page has no box.
let reachBox: { reach: () => void } | null = null;

/**
 * Names `ref`'s element as the page's search box while it is mounted. A box that waits behind a
 * control, as a header's does on a phone, gives `open` instead: `/` calls it to show the box.
 */
export function usePageSearchBox(ref: RefObject<HTMLElement | null>, open?: () => void): void {
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const entry = { reach: open ?? (() => element.focus()) };
    reachBox = entry;
    return () => {
      if (reachBox === entry) reachBox = null;
    };
  }, [ref, open]);
}

/** Focuses the page's search box, or opens it, and says whether the page has one. */
export function focusPageSearchBox(): boolean {
  if (reachBox === null) return false;
  reachBox.reach();
  return true;
}
