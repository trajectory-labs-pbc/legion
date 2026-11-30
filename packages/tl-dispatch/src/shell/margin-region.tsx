import { Suspense } from "react";

import { lazyNamed } from "@/loading/lazy-named";
import { ErrorBoundary } from "@/upstream/shell";
import type { ShellPreferences } from "./use-shell-preferences";

type MarginModule = typeof import("@/features/margin");

type MarginRegionProps = {
  hasMargin: boolean;
  pathname: string;
  preferences: Pick<
    ShellPreferences,
    "marginHidden" | "setMarginHidden" | "marginWidth" | "setMarginWidth"
  >;
};

/** The margin's region over the pane that `load` brings, drawing nothing until it arrives. */
export function marginRegion(load: () => Promise<MarginModule>) {
  const MarginPane = lazyNamed(load, "MarginPane");
  return function MarginRegion({ hasMargin, pathname, preferences }: MarginRegionProps) {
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
  };
}

/** The margin beside a page that has one, an issue or a document. Its code is its own chunk,
 *  loaded after the first paint: nothing of it is on any page's first frame. */
export const MarginRegion = marginRegion(() => import("@/features/margin"));
