import { LoadingState } from "@legion/ui/blocks/states";
import { Skeleton } from "@legion/ui/ui/skeleton";
import type { ReactNode } from "react";

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

/** The list while its first read runs: still one-line rows (ES4). */
export function IssuesLoading(): ReactNode {
  return (
    <LoadingState label="Loading issues">
      {ROWS.map((row) => (
        <div className="flex h-list-row-1 items-center gap-2 px-3" key={row}>
          <Skeleton className="size-3.5 shrink-0" />
          <Skeleton className="h-3 w-14 shrink-0" />
          <Skeleton className="size-3.5 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="ml-auto size-6 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-6 shrink-0" />
        </div>
      ))}
    </LoadingState>
  );
}

/** What the list's failure says. */
export const ISSUES_FAILURE = {
  description: "Dispatch did not send the issues.",
  noun: "the issues",
};
