import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { isDrawn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import type { Read, ReadFault } from "@/data/read";
import { SkeletonRows } from "@/loading/page-skeleton";

/** The list's failed read, announced, with its Retry when another read can help (INB-29). */
function InboxFailed({ fault }: { fault: ReadFault }): ReactNode {
  return (
    <ErrorState
      action={
        fault.retry === undefined ? undefined : (
          <Button loading={fault.retrying} onClick={fault.retry} size="sm" variant="outline">
            Retry
          </Button>
        )
      }
      description="Dispatch did not send the list."
      title="Could not load your inbox."
    />
  );
}

/**
 * The list's part for its read: loading, failed, `empty` when it draws something, else the rows.
 * No `empty` is a list with rows, or one that does not say it is empty (INB-34).
 */
export function InboxListBoundary({
  read,
  empty,
  grouped,
  children,
}: {
  read: Read<unknown>;
  empty?: ReactNode;
  /** The list draws group headers: every grouping but None. */
  grouped: boolean;
  children: ReactNode;
}): ReactNode {
  const state =
    read.state === "loading"
      ? "loading"
      : read.state === "error"
        ? "failed"
        : isDrawn(empty)
          ? "empty"
          : "ready";
  return (
    <ReadBoundary
      empty={empty}
      failed={read.state === "error" ? <InboxFailed fault={read} /> : null}
      // Still two-line rows while it loads (INB-28), as many as the route's fallback draws.
      loading={<SkeletonRows grouped={grouped} label="Loading your inbox" lines={2} />}
      state={state}
    >
      {children}
    </ReadBoundary>
  );
}
