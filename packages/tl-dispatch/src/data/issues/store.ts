import { useQueryClient } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { IssueSummary } from "@/upstream/contract";
import { type Read, useRead } from "../read";

/** How often the store reads the issues that changed, while the tab shows. */
export const CHANGED_READ_EVERY_MS = 30_000;
/** How often the store reads every open issue again: it repairs a change the changed read missed. */
export const FULL_READ_EVERY_MS = 600_000;
/** How far before the newest update a changed read starts, so a write in the same second is read. */
export const CHANGED_OVERLAP_MS = 5_000;

/** One read of the issue list, unpaged so it is one snapshot: every open issue, or every issue
 *  updated at or after a time, open or closed. */
export type IssueListQuery = { open: true } | { updated_since: string };

export type IssueList = (query: IssueListQuery) => Promise<readonly IssueSummary[]>;

/** Every open issue the person can read, of every project. */
export interface OpenIssues {
  readonly byKey: ReadonlyMap<string, IssueSummary>;
  /** The newest `updated_at` of any issue read, open or closed, in the server's clock. */
  readonly newest: string | undefined;
  /** When the last full read started, in the browser's clock. */
  readonly fullAt: number;
}

/** Open as the server's `open=true` reads it. */
const isOpen = (issue: IssueSummary) => issue.closed_at == null;

function newestOf(rows: readonly IssueSummary[], start: string | undefined): string | undefined {
  let newest = start;
  for (const { updated_at } of rows) {
    if (newest === undefined || Date.parse(updated_at) > Date.parse(newest)) newest = updated_at;
  }
  return newest;
}

/**
 * The open issues after one read. With no update read yet, or the last full read 10 minutes old,
 * it reads every open issue. Otherwise it reads the issues updated since the newest update read, less the
 * overlap, and applies those that change something: an open one is put, a closed one leaves.
 * When nothing changed it answers `previous` itself, so no view draws again.
 */
export async function readOpenIssues(
  list: IssueList,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  if (previous?.newest === undefined || now - previous.fullAt >= FULL_READ_EVERY_MS) {
    const rows = await list({ open: true });
    return {
      byKey: new Map(rows.map((issue) => [issue.key, issue])),
      newest: newestOf(rows, undefined),
      fullAt: now,
    };
  }
  const since = new Date(Date.parse(previous.newest) - CHANGED_OVERLAP_MS).toISOString();
  const changed = await list({ updated_since: since });
  let byKey: Map<string, IssueSummary> | undefined;
  for (const issue of changed) {
    const held = previous.byKey.get(issue.key);
    const same = isOpen(issue) ? held?.updated_at === issue.updated_at : held === undefined;
    if (same) continue;
    byKey ??= new Map(previous.byKey);
    if (isOpen(issue)) byKey.set(issue.key, issue);
    else byKey.delete(issue.key);
  }
  const newest = newestOf(changed, previous.newest);
  if (byKey === undefined && newest === previous.newest) return previous;
  return { byKey: byKey ?? previous.byKey, newest, fullAt: previous.fullAt };
}

/** The store's key. No upstream refresh target names it, so only a refresh of the whole cache
 *  reads it, and that read is a changed read. */
export const openIssuesKey = ["tl-dispatch", "open-issues"] as const;

/**
 * Every open issue the person can read, while a view that needs it is mounted and `enabled`.
 * React Query pauses the 30-second changed read while the tab is hidden, and reads on the
 * tab's return; a failed read keeps the last issues and reports itself as `refreshError`.
 */
export function useOpenIssues({ enabled = true }: { enabled?: boolean } = {}): Read<OpenIssues> {
  const client = useQueryClient();
  return useRead({
    queryKey: openIssuesKey,
    queryFn: () =>
      readOpenIssues(
        (query) => api.listIssues(query),
        client.getQueryData<OpenIssues>(openIssuesKey),
        Date.now()
      ),
    enabled,
    refetchInterval: CHANGED_READ_EVERY_MS,
  });
}
