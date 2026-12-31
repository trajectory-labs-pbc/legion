import { lazyOverlay } from "@/loading/lazy-region";
import { useCloseOnNavigation } from "@/upstream/shell";

const load = () => import("@/upstream/widgets/inbox-drawer");
const Drawer = lazyOverlay("the Inbox drawer", load, "InboxDrawer");

/** Starts the load of the drawer's code, before a press opens it. */
export function preloadInboxDrawer(): void {
  // A failed load fails the open too, which shows it.
  void load().catch(() => undefined);
}

/** The inbox drawer, whose code loads the first time it opens; a move to another page closes it. */
export function InboxDrawer({ onClose, open }: { onClose: () => void; open: boolean }) {
  useCloseOnNavigation(open, onClose);
  return <Drawer onClose={onClose} open={open} />;
}
