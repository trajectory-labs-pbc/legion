import { type RefObject, useLayoutEffect, useRef, useState } from "react";

/** The attribute on each row's key box, which the list measures. */
export const KEY_SLOT = "issue-key";

/**
 * A list's key column (LR2): as wide as its longest key, measured once for each set of keys the
 * list draws, before the browser paints, so no key is cut and none runs under its title. The
 * list puts `listRef` on the element around its rows and hands `keyWidth` to each row; until a
 * set is measured, and where nothing has a width (no layout), each key keeps its own width.
 */
export function useKeyColumn(keys: readonly string[]): {
  listRef: RefObject<HTMLDivElement | null>;
  keyWidth: number | undefined;
} {
  const listRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<{ keys: string; width: number | undefined }>();
  const drawn = keys.join(" ");
  const current = measured?.keys === drawn ? measured : undefined;
  useLayoutEffect(() => {
    if (current !== undefined || listRef.current === null) return;
    const widths = [...listRef.current.querySelectorAll(`[data-slot=${KEY_SLOT}]`)].map(
      (key) => key.getBoundingClientRect().width
    );
    const widest = Math.ceil(Math.max(0, ...widths));
    setMeasured({ keys: drawn, width: widest === 0 ? undefined : widest });
  }, [current, drawn]);
  return { listRef, keyWidth: current?.width };
}
