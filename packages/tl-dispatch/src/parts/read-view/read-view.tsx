import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState, LoadingState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { Skeleton } from "@legion/ui/components/skeleton";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { useSkeletonDue } from "@/loading/page-skeleton";

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

/** Still one-line rows, after the skeleton's wait (ES4). */
function LoadingRows({ label }: { label: string }): ReactNode {
  if (!useSkeletonDue()) return null;
  return (
    <LoadingState label={label}>
      {ROWS.map((row) => (
        <div className="mx-inset flex h-list-row-1 items-center gap-2 px-row-pad" key={row}>
          <Skeleton className="size-3.5 shrink-0 rounded-full" />
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="ml-auto h-3 w-8" />
        </div>
      ))}
    </LoadingState>
  );
}

/**
 * A view's read: still rows while it loads, its failure with Retry where another read can help, the
 * `empty` part when `isEmpty` says so, else `children` with the data.
 */
export function ReadView<T>({
  read,
  noun,
  isEmpty = () => false,
  empty = null,
  children,
}: {
  read: Read<T>;
  /** What the view lists, for "Loading …" and "Could not load …". */
  noun: string;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
}): ReactNode {
  const state =
    read.state === "loading"
      ? "loading"
      : read.state === "error"
        ? "failed"
        : isEmpty(read.data)
          ? "empty"
          : "ready";
  return (
    <ReadBoundary
      empty={empty}
      failed={
        read.state === "error" ? (
          <ErrorState
            action={
              read.retry === undefined ? undefined : (
                <Button loading={read.retrying} onClick={read.retry} size="sm" variant="outline">
                  Retry
                </Button>
              )
            }
            description="Dispatch did not send them."
            title={`Could not load ${noun}.`}
          />
        ) : null
      }
      loading={<LoadingRows label={`Loading ${noun}`} />}
      state={state}
    >
      {read.state === "ready" ? children(read.data) : null}
    </ReadBoundary>
  );
}
