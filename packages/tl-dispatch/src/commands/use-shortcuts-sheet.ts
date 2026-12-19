import { useCallback, useState } from "react";
import { appKeymap } from "@/upstream/keys";

import { appCatalog } from "./app-catalog";
import { appStack } from "./engine-stack";
import { liveShortcuts, type ShortcutSection } from "./live-shortcuts";
import { UPSTREAM_LABELS } from "./upstream-labels";

function readLiveShortcuts(): ShortcutSection[] {
  return liveShortcuts(
    appKeymap.describe(),
    appStack.now().liveScopes(),
    appCatalog,
    UPSTREAM_LABELS
  );
}

export interface ShortcutsSheetState {
  open: boolean;
  sections: readonly ShortcutSection[];
  setOpen: (open: boolean) => void;
  toggle: () => void;
}

/**
 * Opening reads the live keys at that moment, before the sheet's own layer covers them: the
 * engine evaluates each gate as it is read.
 */
export function useShortcutsSheet(): ShortcutsSheetState {
  const [state, setState] = useState<{ open: boolean; sections: readonly ShortcutSection[] }>({
    open: false,
    sections: [],
  });
  const setOpen = useCallback((open: boolean) => {
    if (open) setState({ open, sections: readLiveShortcuts() });
    else setState((current) => ({ ...current, open }));
  }, []);
  // The key reads the last commit's toggle, so this open is the one on screen.
  const toggle = useCallback(() => setOpen(!state.open), [setOpen, state.open]);
  return { ...state, setOpen, toggle };
}
