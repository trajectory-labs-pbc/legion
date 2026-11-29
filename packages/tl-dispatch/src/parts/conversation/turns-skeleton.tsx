import { LoadingState } from "@legion/ui/blocks/loading-state";
import { Skeleton } from "@legion/ui/components/skeleton";
import type { ReactNode } from "react";

import { useSkeletonDue } from "@/loading/page-skeleton";

/** The still turns: an agent's name line and text, a person's bubble at the right, an agent's. */
const TURNS = [
  { key: "agent-1", from: "agent", lines: ["w-11/12", "w-4/5", "w-3/5"] },
  { key: "person", from: "person", lines: [] },
  { key: "agent-2", from: "agent", lines: ["w-5/6", "w-2/3"] },
] as const;

/** A conversation while it connects (ES4): still turns in the shape `Message` draws, after the one
 *  wait, never a sentence. */
export function TurnsSkeleton({ label }: { label: string }): ReactNode {
  const due = useSkeletonDue();
  return (
    <LoadingState label={label}>
      {due ? (
        <div className="flex flex-col gap-6" data-slot="turns-skeleton">
          {TURNS.map((turn) =>
            turn.from === "agent" ? (
              <div className="flex flex-col gap-2" key={turn.key}>
                <Skeleton className="h-3 w-24" />
                {turn.lines.map((width) => (
                  <Skeleton className={`h-3 ${width}`} key={width} />
                ))}
              </div>
            ) : (
              <div className="flex justify-end" key={turn.key}>
                <Skeleton className="h-10 w-2/5" />
              </div>
            )
          )}
        </div>
      ) : null}
    </LoadingState>
  );
}
