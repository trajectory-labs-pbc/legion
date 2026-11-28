import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { ReadFailure } from "@/data/read-failure";
import { PaneSkeleton, SkeletonRows } from "@/loading/page-skeleton";

/**
 * A view's read: still rows while it loads, its failure with Retry where another read can help, the
 * `empty` part when `isEmpty` says so, else `children` with the data. In a pane (`kind="pane"`) it
 * loads as three still lines and fails as one announced line with its Retry (ES6, ES7).
 */
export function ReadView<T>({
  read,
  noun,
  kind = "list",
  isEmpty = () => false,
  empty = null,
  children,
}: {
  read: Read<T>;
  /** What the view lists, for "Loading …" and "Could not load …". */
  noun: string;
  /** Where it draws: a list's own column, or a part of a pane's body. */
  kind?: "list" | "pane";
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
  let failed: ReactNode = null;
  if (read.state === "error") {
    failed =
      kind === "pane" ? (
        <ReadFailure fault={read} noun={noun} />
      ) : (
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
      );
  }
  return (
    <ReadBoundary
      empty={empty}
      failed={failed}
      loading={
        kind === "pane" ? (
          <PaneSkeleton label={`Loading ${noun}`} />
        ) : (
          <SkeletonRows label={`Loading ${noun}`} />
        )
      }
      state={state}
    >
      {read.state === "ready" ? children(read.data) : null}
    </ReadBoundary>
  );
}
