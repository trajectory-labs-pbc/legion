import { useEffect } from "react";
import { ShortcutsSheet } from "@/commands/shortcuts-sheet";
import type { ShortcutsSheetState } from "@/commands/use-shortcuts-sheet";
import { lazyOverlay, lazyRegion } from "@/loading/lazy-region";
import { SearchPalette } from "@/upstream/widgets/search-palette";

const loadCreate = () => import("@/upstream/widgets/create-issue");
// Drawn only while open, so each open starts a fresh draft: a region, not an overlay.
const CreateIssueDialog = lazyRegion("a new issue", loadCreate, "CreateIssueDialog");
// Opened now and then, so its code loads the first time it opens.
const FlagsDialog = lazyOverlay("the flags", () => import("./flags-dialog"), "FlagsDialog");

/** Search, the shortcuts sheet, the flags and a new issue. */
export function ShellDialogs({
  closeCreate,
  closeSearch,
  createOpen,
  flagsOpen,
  newIssuePage,
  setFlagsOpen,
  searchOpen,
  shortcuts,
}: {
  closeCreate: () => void;
  closeSearch: () => void;
  createOpen: boolean;
  flagsOpen: boolean;
  /** The reader draws the new issue page, which the new issue's project follows. */
  newIssuePage: boolean;
  setFlagsOpen: (open: boolean) => void;
  searchOpen: boolean;
  shortcuts: ShortcutsSheetState;
}) {
  useEffect(() => {
    // Out of the entry chunk, but loaded with the shell, so `c` opens it at once. A failed load
    // fails the open too, which shows it.
    void loadCreate().catch(() => undefined);
  }, []);
  return (
    <>
      <SearchPalette onClose={closeSearch} open={searchOpen} />
      <ShortcutsSheet
        onOpenChange={shortcuts.setOpen}
        open={shortcuts.open}
        sections={shortcuts.sections}
      />
      <FlagsDialog onOpenChange={setFlagsOpen} open={flagsOpen} />
      {createOpen ? <CreateIssueDialog newPage={newIssuePage} onClose={closeCreate} /> : null}
    </>
  );
}
