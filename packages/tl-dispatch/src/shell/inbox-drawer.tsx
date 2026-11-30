import type { ComponentProps, ReactNode } from "react";
import { InboxDrawer as UpstreamInboxDrawer } from "@/upstream/widgets/inbox-drawer";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";

/** Upstream's Inbox drawer, whose documents are edited in the read view's type
 *  (`ReadingEditorProvider`). */
export function InboxDrawer(props: ComponentProps<typeof UpstreamInboxDrawer>): ReactNode {
  return (
    <ReadingEditorProvider>
      <UpstreamInboxDrawer {...props} />
    </ReadingEditorProvider>
  );
}
