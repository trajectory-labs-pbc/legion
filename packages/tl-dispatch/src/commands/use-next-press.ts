import { useEffect } from "react";

/**
 * While `active`, the reader's next key or press anywhere on the page calls `onPress`, before
 * the key or the press does its own work, which it still does: what a line said for the moment
 * the reader came back to ends there. Give a stable `onPress`.
 */
export function useNextPress(active: boolean, onPress: () => void): void {
  useEffect(() => {
    if (!active) return;
    document.addEventListener("keydown", onPress, true);
    document.addEventListener("pointerdown", onPress, true);
    return () => {
      document.removeEventListener("keydown", onPress, true);
      document.removeEventListener("pointerdown", onPress, true);
    };
  }, [active, onPress]);
}
