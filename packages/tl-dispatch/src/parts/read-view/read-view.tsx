import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { listOutset } from "@legion/ui/lib/typography";
import type { ReactNode } from "react";

import type { Read, ReadFault } from "@/data/read";
import { ReadFailure } from "@/data/read-failure";
import { SkeletonRows } from "@/loading/page-skeleton";
import { PaneSkeleton } from "@/loading/pane-skeleton";

/** A titled list's skeleton is short: it sits among a record's other parts. */
const SECTION_ROWS = 3;

/** What the page's one sentence says of a failed read, by why it failed. */
function whyFailed(fault: ReadFault, one: boolean): string {
  if (fault.refusal === "forbidden") return `You may not see ${one ? "it" : "them"}.`;
  if (fault.refusal === "not-found")
    return `${one ? "It is" : "They are"} gone, or the link is wrong.`;
  return `Dispatch did not send ${one ? "it" : "them"}.`;
}

/**
 * A failed read of a page (ES6), the one place the app draws it: `ErrorState` under the page's
 * real header, "Could not load `noun`.", one sentence, and Retry in `action` where a second try can
 * work. A read Dispatch refused for good (403, 404) has no Retry, and its sentence says why (IE5).
 * Retry shows that it runs. A record page draws it under its bar and breadcrumb.
 */
export function PageFailure({
  fault,
  noun,
  one = false,
}: {
  fault: ReadFault;
  noun: string;
  /** It names one record ("the priority"), not a list. */
  one?: boolean;
}): ReactNode {
  return (
    <ErrorState
      action={
        fault.retry === undefined ? undefined : (
          <Button loading={fault.retrying} onClick={fault.retry} size="sm" variant="outline">
            Retry
          </Button>
        )
      }
      description={whyFailed(fault, one)}
      title={`Could not load ${noun}.`}
    />
  );
}

/**
 * A read as a view draws it: still rows of the list's line count while it loads (ES4), its failure
 * (ES6), the `empty` part when `isEmpty` says so, else `children` with the data.
 * - `list`, a page's list: the page's failure, `PageFailure`, under its real header.
 * - `pane`, a part of a pane's body: three still lines, and the compact `ReadFailure`.
 * - `section`, a titled list inside a record or a pane (IV2): its skeleton rows and its rows pulled
 *   out by the gutter (`listOutset`), so their glyphs sit on the text's edge; its failure, the
 *   compact `ReadFailure`, and its `empty` part stay on the text.
 */
export function ReadView<T>({
  read,
  noun,
  kind = "list",
  isEmpty = () => false,
  empty = null,
  lines = 1,
  grouped = false,
  one = false,
  children,
}: {
  read: Read<T>;
  /** What the view lists, for "Loading …" and "Could not load …". */
  noun: string;
  /** `noun` names one thing ("the pipeline"), not a list, for the failure's sentence. */
  one?: boolean;
  /** Where it draws: a page's list, a part of a pane's body, or a titled list in a text box. */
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
      kind === "list" ? (
        <PageFailure fault={read} noun={noun} one={one} />
      ) : (
        <ReadFailure fault={read} noun={noun} />
      );
  }
  const rows = read.state === "ready" ? children(read.data) : null;
  return (
    <ReadBoundary
      empty={empty}
      failed={failed}
      loading={
        kind === "pane" ? (
          <PaneSkeleton label={`Loading ${noun}`} />
        ) : kind === "section" ? (
          <div className={listOutset}>
            <SkeletonRows
              grouped={grouped}
              label={`Loading ${noun}`}
              lines={lines}
              rows={SECTION_ROWS}
            />
          </div>
        ) : (
          <SkeletonRows grouped={grouped} label={`Loading ${noun}`} lines={lines} />
        )
      }
      state={state}
    >
      {kind === "section" ? <div className={listOutset}>{rows}</div> : rows}
    </ReadBoundary>
  );
}
