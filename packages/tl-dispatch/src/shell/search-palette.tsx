import { Input } from "@legion/ui/components/input";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { paletteActions, usePaletteCloseKey } from "@/commands/palette-keys";
import { useSearchPalette } from "@/data/search-palette";
import type { PaletteView } from "@/features/search";
import { loadNamed } from "@/loading/lazy-named";
import { useAddress, useNavigateHref } from "@/navigation/hooks";
import { useCloseOnNavigation, useDialog } from "@/upstream/shell";

let view: typeof PaletteView | undefined;
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

/**
 * Loads the palette's rows once: the shell asks on its first paint, so they are in before a
 * person presses `$mod+k`. The box and its keys are in the entry, so a key typed right after the
 * palette opens reaches the box, and Enter runs the row in front, whether the rows are drawn yet
 * or not.
 */
export function loadPaletteView(
  load: () => Promise<{ PaletteView: typeof PaletteView }> = () => import("@/features/search")
): Promise<void> {
  loading ??= loadNamed(load, "PaletteView").then(
    (loaded) => {
      view = loaded;
      for (const listener of listeners) listener();
    },
    (error: unknown) => {
      console.error("Dispatch: the search palette's rows failed to load", error);
    }
  );
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Search and commands, over the page (`$mod+k`). Each open starts afresh. */
export function SearchPalette({ onClose, open }: { onClose: () => void; open: boolean }) {
  // A chosen command runs once the palette is gone and the focus is back on the page, which the
  // dialog's cleanup does on the commit that closes it, before this effect.
  const pendingAction = useRef<(() => void) | null>(null);
  useEffect(() => {
    void loadPaletteView();
  }, []);
  useEffect(() => {
    if (open) return;
    const run = pendingAction.current;
    pendingAction.current = null;
    run?.();
  }, [open]);
  if (!open) return null;
  return (
    <PaletteDialog
      onAction={(run) => {
        pendingAction.current = run;
      }}
      onClose={onClose}
    />
  );
}

function PaletteDialog({
  onAction,
  onClose,
}: {
  onAction: (run: () => void) => void;
  onClose: () => void;
}): ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  // Read on the first render, while the focus is still on what opened the palette: a command
  // bound to the row in hand is offered only while that row holds the focus.
  const [actions] = useState(paletteActions);
  const model = useSearchPalette({
    actions,
    address: useAddress(),
    navigate: useNavigateHref(),
    onAction,
    onClose,
  });
  const dialog = useDialog<HTMLDivElement>({ initialFocusRef: inputRef, onClose, open: true });
  usePaletteCloseKey(onClose);
  useCloseOnNavigation(true, onClose);
  const View = useSyncExternalStore(subscribe, () => view);
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-50 bg-scrim/50" onClick={onClose} />
      {/* Below the top bar, to the screen's foot; only the list scrolls. */}
      <div className="pointer-events-none fixed inset-x-0 top-12 bottom-0 z-50 flex items-start justify-center xl:top-20 xl:bottom-4 xl:px-4">
        <div
          aria-label="Search"
          aria-modal="true"
          className="pointer-events-auto flex max-h-full w-full flex-col overflow-hidden rounded-b-xl border border-border bg-popover text-popover-foreground shadow-dialog xl:max-w-2xl xl:rounded-xl"
          ref={dialog.containerRef}
          role="dialog"
        >
          {View === undefined ? null : <View model={model} part="head" />}
          <div className="shrink-0 border-b border-border p-3">
            {/* The palette's edge is the field's: it draws no box of its own inside it. */}
            <Input
              aria-activedescendant={model.activeId}
              aria-controls="search-results"
              aria-expanded={model.rows.length > 0}
              aria-label="Search"
              className="border-transparent bg-transparent"
              onChange={(event) => model.setQuery(event.target.value)}
              onKeyDown={model.onKeyDown}
              placeholder="Search Dispatch"
              ref={inputRef}
              role="combobox"
              type="search"
              value={model.query}
            />
          </div>
          {View === undefined ? null : <View model={model} part="body" />}
        </div>
      </div>
    </>
  );
}
