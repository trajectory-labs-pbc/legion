import { HeaderStartContext, useHeaderStart } from "@legion/ui/lib/header-start";
import { type ReactNode, Suspense, useLayoutEffect } from "react";

import { useMountedConversations } from "@/data/live-views";
import { lazyNamed } from "@/loading/lazy-named";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { ErrorBoundary } from "@/upstream/shell";

const AgentConversation = lazyNamed(() => import("@/features/agents"), "AgentConversation");

/**
 * The live conversations the shell keeps mounted beside the routes, as upstream's registry says:
 * the one the address names, in front, and the one the reader just left, hidden but laid out so
 * it keeps the reader's place.
 */
export function LiveViews({ front }: { front: string | null }): ReactNode {
  const { mounted, show } = useMountedConversations();
  const start = useHeaderStart();
  // Before paint, so the view the address names mounts in the commit the address changed in.
  useLayoutEffect(() => show(front), [front, show]);
  return mounted.map((sessionId) => {
    const inFront = sessionId === front;
    return (
      <div
        aria-hidden={inFront ? undefined : "true"}
        className={inFront ? "flex min-h-0 flex-1 flex-col" : "invisible fixed inset-0"}
        data-front={inFront ? "true" : "false"}
        data-session-id={sessionId}
        data-testid="agent-live-view"
        key={sessionId}
      >
        <ErrorBoundary region="this live view" resetKey={sessionId}>
          {/* While its code loads, the record's frame (ES4); a view behind the page draws none. */}
          <Suspense fallback={inFront ? <RecordSkeleton label="Loading the conversation" /> : null}>
            {/* A view behind the page draws no Show sidebar: the page in front has the one. */}
            <HeaderStartContext value={inFront ? start : null}>
              <AgentConversation front={inFront} sessionId={sessionId} />
            </HeaderStartContext>
          </Suspense>
        </ErrorBoundary>
      </div>
    );
  });
}
