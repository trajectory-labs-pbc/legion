import { useEffect, useLayoutEffect, useRef } from "react";

/** A modifier pressed alone, as at the start of a shortcut. */
const MODIFIERS = new Set(["Alt", "Control", "Meta", "Shift"]);

/**
 * While `active`, the reader's next key or click anywhere on the page calls `onPress`, before
 * the key or the click does its own work, which it still does: what a line said for the moment
 * the reader came back to ends there. A click, not a press, so the line goes after the click
 * has found its row; a modifier alone is no key. The last render's `onPress` runs.
 */
export function useNextPress(active: boolean, onPress: () => void): void {
  const latest = useRef(onPress);
  useLayoutEffect(() => {
    latest.current = onPress;
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (!MODIFIERS.has(event.key)) latest.current();
    };
    const click = () => latest.current();
    document.addEventListener("keydown", key, true);
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("click", click, true);
    };
  }, [active]);
}
