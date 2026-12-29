import { lazyOverlay } from "@/loading/lazy-region";
import { IS_MAC } from "./key-chips";
import type { ShortcutsSheetProps } from "./shortcuts-sheet-view";

const View = lazyOverlay(
  "the shortcuts sheet",
  () => import("./shortcuts-sheet-view"),
  "ShortcutsSheetView"
);

export function ShortcutsSheet(props: Omit<ShortcutsSheetProps, "mac">) {
  return <View {...props} mac={IS_MAC} />;
}
