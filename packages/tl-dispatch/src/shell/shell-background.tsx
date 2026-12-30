import { useAgentPinWrite, usePinsMigration } from "@/data/agent-pins";
import { useRecordRecents } from "@/data/recents";
import { AgentRegistryPoller, LinkClickHost } from "@/upstream/shell";
import { RefPreviewHost } from "@/upstream/widgets/ref-preview";
import { SelectedWordsBar } from "@/upstream/widgets/selected-words-bar";
import { InboxDrawer } from "./inbox-drawer";
import { PushUpkeep } from "./push-upkeep";
import { useWarmCode } from "./use-warm-code";

/** What runs behind every page: the recents, the pinned agents, the registry read, the inbox
 *  drawer, the notifications, the links of Markdown bodies, the reference previews, the bar over
 *  selected words, and the code loaded ahead. */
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
  useWarmCode();
  usePinsMigration(login, useAgentPinWrite({ unasked: true }));
  return (
    <>
      <AgentRegistryPoller />
      <PushUpkeep login={login} />
      <InboxDrawer onClose={closeInboxDrawer} open={inboxDrawerOpen} />
      <LinkClickHost />
      <RefPreviewHost surface="reference-hover-card" />
      <SelectedWordsBar />
    </>
  );
}
