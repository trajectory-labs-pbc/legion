import { useAgentPinWrite, useLiveViewPins, usePinsMigration } from "@/data/agent-pins";
import { useRecordRecents } from "@/data/recents";
import { lazyOverlay } from "@/loading/lazy-region";
import { AgentRegistryPoller } from "@/upstream/shell";
import { RefPreviewHost, useNoEmptyRefPreviews } from "@/upstream/widgets/ref-preview";

// Upstream's whole Inbox, which closed draws nothing: it loads the first time it opens.
const InboxDrawer = lazyOverlay(
  "the Inbox drawer",
  () => import("@/upstream/widgets/inbox-drawer"),
  "InboxDrawer"
);

/** What runs behind every page: the recents, the pinned agents, the registry read, the inbox
 *  drawer and the reference previews. */
export function ShellBackground({
  login,
  inboxDrawerOpen,
  closeInboxDrawer,
}: {
  login: string;
  inboxDrawerOpen: boolean;
  closeInboxDrawer: () => void;
}) {
  useRecordRecents();
  useLiveViewPins();
  usePinsMigration(login, useAgentPinWrite());
  useNoEmptyRefPreviews();
  return (
    <>
      <AgentRegistryPoller />
      <InboxDrawer onClose={closeInboxDrawer} open={inboxDrawerOpen} />
      <RefPreviewHost surface="reference-hover-card" />
    </>
  );
}
