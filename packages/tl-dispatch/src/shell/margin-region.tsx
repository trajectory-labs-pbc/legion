import { Suspense } from "react";

import { lazyNamed } from "@/loading/lazy-named";
import { ErrorBoundary } from "@/upstream/shell";
import type { ShellPreferences } from "./use-shell-preferences";

// The margin's code loads after the first paint: nothing of it is on any page's first frame.
const MarginPane = lazyNamed(() => import("@/features/margin"), "MarginPane");

/** The margin beside a page that has one: an issue or a document. */
export function MarginRegion({
  hasMargin,
  pathname,
  preferences,
}: {
  hasMargin: boolean;
  pathname: string;
  preferences: Pick<
    ShellPreferences,
    "marginHidden" | "setMarginHidden" | "marginWidth" | "setMarginWidth"
  >;
}) {
  return (
    <ErrorBoundary region="the margin" resetKey={pathname}>
      <Suspense fallback={null}>
        <MarginPane
          collapsed={preferences.marginHidden}
          hasMargin={hasMargin}
          onCollapsedChange={preferences.setMarginHidden}
          onWidthChange={preferences.setMarginWidth}
          width={preferences.marginWidth}
        />
      </Suspense>
    </ErrorBoundary>
  );
}
