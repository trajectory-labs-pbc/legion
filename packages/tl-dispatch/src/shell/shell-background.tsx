import { useAgentPinWrite, usePinsMigration } from "@/data/agent-pins";
import { useRecordRecents } from "@/data/recents";
import { AgentRegistryPoller } from "@/upstream/shell";
import { InboxDrawer } from "@/upstream/widgets/inbox-drawer";
import { RefPreviewHost } from "@/upstream/widgets/ref-preview";
import { SelectedWordsBar } from "@/upstream/widgets/selected-words-bar";

/** What runs behind every page: the recents, the pinned agents, the registry read, the inbox
 *  drawer, the reference previews and the bar over selected words. */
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
  usePinsMigration(login, useAgentPinWrite());
  return (
    <>
      <AgentRegistryPoller />
      <InboxDrawer onClose={closeInboxDrawer} open={inboxDrawerOpen} />
      <RefPreviewHost surface="reference-hover-card" />
      <SelectedWordsBar />
    </>
  );
}
