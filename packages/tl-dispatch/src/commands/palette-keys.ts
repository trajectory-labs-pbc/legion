import { appKeymap, DIALOG_SCOPE, type KeymapAction, useKeymap } from "@/upstream/keys";

/** A command the palette lists: its label, its keys and its run, as the key engine holds it. */
export type PaletteAction = KeymapAction;

/** The commands the palette offers right now, each with its keys, read where the focus is. */
export const paletteActions = (): readonly PaletteAction[] => appKeymap.actions();

/** `$mod+k` closes the open palette: a dialog masks the global key that opened it. */
export function usePaletteCloseKey(onClose: () => void): void {
  useKeymap(DIALOG_SCOPE, [
    { id: "search-close", inEditable: true, keys: "$mod+k", label: "Close search", run: onClose },
  ]);
}
