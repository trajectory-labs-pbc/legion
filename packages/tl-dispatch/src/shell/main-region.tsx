import { cn } from "@legion/ui/lib/utils";
import { Suspense } from "react";
import { PageRoutes } from "@/navigation/route-tree";
import { ForkView } from "@/upstream/mark";
import {
  ChoiceSwapRange,
  DOCUMENT_SCROLL_ATTRIBUTE,
  ErrorBoundary,
  NO_HOVER_PREVIEW_ATTRIBUTE,
} from "@/upstream/shell";
import { MountedLiveViews } from "@/upstream/widgets/live-views";

import { AgentsButton } from "./agents-button";
import type { ShellLayout } from "./use-shell-layout";

/** Main: the page outlet, and the live views that outlive the route that opened them. */
export function MainRegion({ shell }: { shell: ShellLayout }) {
  const { fillsViewport, flush, issueFrame, mainRef, pathname, threadsTab } = shell;
  const Fallback = shell.pageFallback;
  const { marginHidden, sidebarHidden } = shell.preferences;
  const agentsCompact = !shell.marginBeside;
  // The page takes the width of the frame: no sidebar and no margin column beside it.
  const fullWidth = issueFrame || (sidebarHidden && !(shell.hasMargin && !marginHidden));
  return (
    <main
      className={
        issueFrame
          ? "min-h-dvh min-w-0 flex-1 bg-background outline-none md:pl-14"
          : cn(
              "min-w-0 flex-1 outline-none",
              flush ? undefined : "p-6",
              fillsViewport
                ? "flex min-h-0 flex-col"
                : threadsTab
                  ? "pb-0"
                  : flush
                    ? "pb-32 xl:pb-0"
                    : "pb-32 xl:pb-6"
            )
      }
      data-shell-layout={fullWidth ? "full-width" : "standard"}
      {...(issueFrame ? { [NO_HOVER_PREVIEW_ATTRIBUTE]: "" } : {})}
      {...(!issueFrame && !fillsViewport ? { [DOCUMENT_SCROLL_ATTRIBUTE]: "" } : {})}
      data-testid="main-content"
      id="main-content"
      ref={mainRef}
      tabIndex={-1}
    >
      <ChoiceSwapRange entry={shell.entry} frame={issueFrame} main={mainRef} />
      <ErrorBoundary region="this page" resetKey={pathname}>
        <ForkView>
          <Suspense fallback={<Fallback />}>
            <PageRoutes />
          </Suspense>
        </ForkView>
      </ErrorBoundary>
      {/* Below 768 px the top bar holds this control. */}
      {shell.workspace.shown && agentsCompact && !shell.compact ? (
        <div className="flex shrink-0 justify-end">
          <AgentsButton agents={shell.agents} />
        </div>
      ) : null}
      <MountedLiveViews
        collapsed={shell.agents.hidden}
        compact={agentsCompact}
        onCollapsedChange={shell.agents.setHidden}
        onSheetClose={() => shell.agents.setSheetOpen(false)}
        onWidthChange={shell.agents.setWidth}
        sheetOpen={shell.agents.sheetOpen}
        sheetTriggerRef={shell.agents.sheetTrigger}
        width={shell.agents.width}
        workspace={shell.workspace}
      />
    </main>
  );
}
