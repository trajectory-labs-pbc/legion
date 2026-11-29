import { type RefObject, useEffect } from "react";

// The search box of the page in front, which `/` focuses; none where the page has no box.
let box: HTMLElement | null = null;

/** Names `ref`'s element as the page's search box while it is mounted. */
export function usePageSearchBox(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    box = element;
    return () => {
      if (box === element) box = null;
    };
  }, [ref]);
}

/** Focuses the page's search box, and says whether it had one. */
export function focusPageSearchBox(): boolean {
  if (box === null) return false;
  box.focus();
  return true;
}
