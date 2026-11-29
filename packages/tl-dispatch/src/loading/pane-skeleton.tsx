import { LoadingState } from "@legion/ui/blocks/loading-state";
import { Skeleton } from "@legion/ui/components/skeleton";
import type { ReactNode } from "react";

import { useSkeletonDue } from "./page-skeleton";

// Its own module: only the lazy pages' panes draw it, so it stays out of the entry.

const PANE_LINES = ["w-4/5", "w-3/5", "w-2/3"];

/** A pane's body while it loads (ES4): three still lines after the one wait, never a sentence. */
export function PaneSkeleton({ label }: { label: string }): ReactNode {
  const due = useSkeletonDue();
  return (
    <LoadingState label={label}>
      {due ? (
        <div className="flex flex-col gap-2">
          {PANE_LINES.map((width) => (
            <Skeleton className={`h-3 ${width}`} key={width} />
          ))}
        </div>
      ) : null}
    </LoadingState>
  );
}
