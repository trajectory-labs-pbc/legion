import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { SkeletonRows } from "@/loading/page-skeleton";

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
      loading={<SkeletonRows label={`Loading ${noun}`} />}
      state={state}
    >
      {read.state === "ready" ? children(read.data) : null}
    </ReadBoundary>
  );
}
