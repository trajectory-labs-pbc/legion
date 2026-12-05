import { createContext, type PointerEvent, useContext, useMemo, useSyncExternalStore } from "react";

/**
 * The row a list with no reading pane highlights (LR3), by its key, and what moves it. A row
 * reads only whether it is the one, so a move draws again the old row and the new one alone.
 */
export interface Highlight {
  readonly key: () => string | undefined;
  readonly set: (key: string | undefined) => void;
  readonly subscribe: (listener: () => void) => () => void;
  /** The pointer moved over the row. */
  readonly hover: (key: string, row: HTMLElement) => void;
}

/** A highlight held outside React; `onHover` runs after a hover moves it. */
export function highlightStore(onHover: (row: HTMLElement) => void): Highlight {
  let current: string | undefined;
  const listeners = new Set<() => void>();
  const set = (key: string | undefined) => {
    if (key === current) return;
    current = key;
    for (const listener of listeners) listener();
  };
  return {
    key: () => current,
    set,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hover: (key, row) => {
      set(key);
      onHover(row);
    },
  };
}

export const HighlightContext = createContext<Highlight | undefined>(undefined);

/** The attribute that names a row's key, which the highlight's moves read. */
export const ROW_KEY = "data-row-key";

const NEVER = () => () => undefined;

/**
 * What a row of a highlighting `List` spreads on its `ListRow`: its key, its highlight, and the
 * pointer and focus that move the highlight to it. Outside such a list, its key alone.
 */
export function useRowHighlight(key: string) {
  const store = useContext(HighlightContext);
  const highlighted = useSyncExternalStore(store?.subscribe ?? NEVER, () => store?.key() === key);
  return useMemo(
    () => ({
      [ROW_KEY]: key,
      "data-highlighted": highlighted ? "" : undefined,
      onPointerMove:
        store === undefined
          ? undefined
          : (event: PointerEvent<HTMLElement>) => store.hover(key, event.currentTarget),
      onFocus: store === undefined ? undefined : () => store.set(key),
    }),
    [key, highlighted, store]
  );
}
