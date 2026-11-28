import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { ReadFailure } from "@/data/read-failure";
import { PaneSkeleton, SkeletonRows } from "@/loading/page-skeleton";

/** A titled list's skeleton is short: it sits among a record's other parts. */
const SECTION_ROWS = 3;

/**
 * A list's read: still rows of its line count while it loads (ES4), its failure as "Could not load
 * `noun`." with Retry where another read can help (ES6), the `empty` part when `isEmpty` says so,
 * else `children` with the data. The page draws it under its real header. A part of a pane's body
 * (`kind="pane"`) loads as three still lines (ES4) and fails as the compact `ReadFailure` (ES6).
 * A titled list inside a page or a pane (`kind="section"`) sits in a full-width block (IV2): its
 * skeleton rows are at the inset, where its rows land, and its failure is `ReadFailure` on the
 * gutter, so only the rows run edge to edge.
 */
export function ReadView<T>({
  read,
  noun,
  kind = "list",
  isEmpty = () => false,
  empty = null,
  lines = 1,
  grouped = false,
  children,
}: {
  read: Read<T>;
  /** What the view lists, for "Loading …" and "Could not load …". */
  noun: string;
  /** Where it draws: a page's list, a part of a pane's body, or a titled list in a full block. */
  kind?: "list" | "pane" | "section";
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** The lines of the list's rows, which its skeleton rows take (ES4). */
  lines?: 1 | 2;
  /** The list draws its rows under group headers, so its skeleton starts with a band (ES4). */
  grouped?: boolean;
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
      ) : kind === "section" ? (
        <div className="px-gutter">
          <ReadFailure fault={read} noun={noun} />
        </div>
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
          <SkeletonRows
            grouped={grouped}
            label={`Loading ${noun}`}
            lines={lines}
            rows={kind === "section" ? SECTION_ROWS : undefined}
          />
        )
      }
      state={state}
    >
      {read.state === "ready" ? children(read.data) : null}
    </ReadBoundary>
  );
}
