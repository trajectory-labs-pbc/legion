import { createContext, type PointerEvent, useContext, useMemo } from "react";

/** The row a list with no reading pane highlights (LR3), by its key, and what moves it. */
export interface Highlight {
  highlighted: string | undefined;
  /** The pointer moved over the row. */
  hover: (key: string, row: HTMLElement) => void;
  /** The row took the focus. */
  focus: (key: string) => void;
}

export const HighlightContext = createContext<Highlight | undefined>(undefined);

/** The attribute that names a row's key, which the highlight's moves read. */
export const ROW_KEY = "data-row-key";

/**
 * What a row of a highlighting `List` spreads on its `ListRow`: its key, its highlight, and the
 * pointer and focus that move the highlight to it. Outside such a list, its key alone.
 */
export function useRowHighlight(key: string) {
  const list = useContext(HighlightContext);
  const highlighted = list?.highlighted === key;
  const hover = list?.hover;
  const focus = list?.focus;
  return useMemo(
    () => ({
      [ROW_KEY]: key,
      "data-highlighted": highlighted ? "" : undefined,
      onPointerMove:
        hover === undefined
          ? undefined
          : (event: PointerEvent<HTMLElement>) => hover(key, event.currentTarget),
      onFocus: focus === undefined ? undefined : () => focus(key),
    }),
    [key, highlighted, hover, focus]
  );
}
