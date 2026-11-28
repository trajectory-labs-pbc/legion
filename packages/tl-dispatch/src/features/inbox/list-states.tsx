import { ReadBoundary } from "@legion/ui/blocks/read-boundary";
import { isDrawn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { SkeletonRows } from "@/loading/page-skeleton";
import { PageFailure } from "@/parts/read-view";

/**
 * The list's part for its read: loading, failed, `empty` when it draws something, else the rows.
 * No `empty` is a list with rows, or one that does not say it is empty (INB-34).
 */
export function InboxListBoundary({
  read,
  empty,
  children,
}: {
  read: Read<unknown>;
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
      failed={read.state === "error" ? <PageFailure fault={read} noun="your inbox" /> : null}
      // Still two-line rows while it loads (INB-28).
      loading={<SkeletonRows label="Loading your inbox" lines={2} rows={6} />}
      state={state}
    >
      {children}
    </ReadBoundary>
  );
}
