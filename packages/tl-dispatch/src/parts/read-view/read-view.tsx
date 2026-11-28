import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { SkeletonRows } from "@/loading/page-skeleton";

/**
 * A list's read: still rows of its line count while it loads (ES4), its failure as "Could not load
 * `noun`." with Retry where another read can help (ES6), the `empty` part when `isEmpty` says so,
 * else `children` with the data. The page draws it under its real header.
 */
export function ReadView<T>({
  read,
  noun,
  isEmpty = () => false,
  empty = null,
  lines = 1,
  children,
}: {
  read: Read<T>;
  /** What the view lists, for "Loading …" and "Could not load …". */
  noun: string;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** The lines of the list's rows, which its skeleton rows take (ES4). */
  lines?: 1 | 2;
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
      loading={<SkeletonRows label={`Loading ${noun}`} lines={lines} />}
      state={state}
    >
      {read.state === "ready" ? children(read.data) : null}
    </ReadBoundary>
  );
}
