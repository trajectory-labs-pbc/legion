import { LoadingState } from "@legion/ui/blocks/states";
import { Skeleton } from "@legion/ui/ui/skeleton";
import type { ReactNode } from "react";

import { type HeldRead, ListBoundary, useHeldRead } from "@/parts/list";

const ROWS = [0, 1, 2, 3, 4, 5];

/** The list while it loads: still two-line rows (INB-28). */
function InboxLoading(): ReactNode {
  return (
    <LoadingState label="Loading your inbox">
      {ROWS.map((row) => (
        <div className="flex h-list-row-2 items-center gap-2 px-3" key={row}>
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-3 w-2/5" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-3 w-3/5" />
              <Skeleton className="ml-auto h-3 w-6" />
            </div>
          </div>
        </div>
      ))}
    </LoadingState>
  );
}

/** The Inbox list's read, held as the shared list holds it (ES4). */
export const useHeldInboxList = useHeldRead;

const FAILURE = { description: "Dispatch did not send the list.", noun: "your inbox" };

/**
 * The list's part for its read: its skeleton, its failure with Retry (INB-29), `empty` when it
 * draws something, else the rows. No `empty` is a list with rows, or one that does not say it is
 * empty (INB-34).
 */
export function InboxListBoundary(props: {
  read: HeldRead<unknown>;
  empty?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return <ListBoundary {...props} failure={FAILURE} skeleton={<InboxLoading />} />;
}
