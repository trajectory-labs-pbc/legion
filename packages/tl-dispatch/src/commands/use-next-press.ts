import { useEffect, useLayoutEffect, useRef } from "react";

const MODIFIERS = new Set(["Alt", "Control", "Meta", "Shift"]);

/**
 * `onPress` ends what a line said for the moment the reader came back to. A click, not a press,
 * so the line goes after the click has found its row; a modifier alone is no key.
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
