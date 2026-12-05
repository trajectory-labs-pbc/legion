import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { ErrorState, LoadingState } from "@legion/ui/blocks/states";
import { isDrawn } from "@legion/ui/lib/utils";
import { Button } from "@legion/ui/ui/button";
import { Skeleton } from "@legion/ui/ui/skeleton";
import type { ReactNode } from "react";

import type { Read, ReadFault } from "@/data/read";
import { lineOf, useFailureFocus } from "@/data/read-failure";
import { useSkeleton } from "@/loading/page-skeleton";

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

/** The list while its first read runs: still one-line rows (ES4). */
function IssuesLoading(): ReactNode {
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

/** The list's failed first read, with its Retry when another read can help (ER1 to ER3). */
function IssuesFailed({ fault }: { fault: ReadFault }): ReactNode {
  const { box, retry } = useFailureFocus<HTMLSpanElement>(fault, { inset: true });
  return (
    <ErrorState
      action={
        fault.retry === undefined ? undefined : (
          <Button
            loading={fault.retrying}
            onClick={fault.retry}
            ref={retry}
            size="sm"
            variant="outline"
          >
            Retry
          </Button>
        )
      }
      description="Dispatch did not send the issues."
      title={<span {...box}>{lineOf(fault, "the issues")}</span>}
    />
  );
}

/** A read as the list shows it: loading while it is out and while its skeleton is held. */
export type HeldRead<T> =
  | { readonly state: "loading"; readonly skeleton: boolean }
  | Exclude<Read<T>, { state: "loading" }>;

/** The list's read held as rule ES4 says: nothing for 200 ms, then the skeleton, kept a moment. */
export function useHeldIssues<T>(read: Read<T>): HeldRead<T> {
  const skeleton = useSkeleton(read.state === "loading");
  return skeleton || read.state === "loading" ? { state: "loading", skeleton } : read;
}

/** The list's part for its read: loading, failed, `empty` when it draws something, else the
 *  rows. */
export function IssuesListBoundary({
  read,
  empty,
  children,
}: {
  read: HeldRead<unknown>;
  empty?: ReactNode;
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
      failed={read.state === "error" ? <IssuesFailed fault={read} /> : null}
      loading={read.state === "loading" && read.skeleton ? <IssuesLoading /> : null}
      state={state}
    >
      {children}
    </ReadBoundary>
  );
}
