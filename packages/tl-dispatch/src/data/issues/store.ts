import { useQueryClient } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { IssueSummary } from "@/upstream/contract";
import { type Read, useRead } from "../read";

const CHANGED_READ_EVERY_MS = 30_000;
/** How often the store reads every open issue again: it repairs a change the changed read missed. */
export const FULL_READ_EVERY_MS = 600_000;
/** How far before the newest update a changed read starts, so a write that commits up to 5 s
 *  after its `updated_at` is still read. */
export const CHANGED_OVERLAP_MS = 5_000;

/** One read of the issue list, unpaged so it is one snapshot: every open issue, or every issue
 *  updated at or after a time, open or closed. */
export type IssueListQuery = { open: true } | { updated_since: string };

/** Every open issue the person can read, of every project. */
export interface OpenIssues {
  readonly byKey: ReadonlyMap<string, IssueSummary>;
  /** The newest `updated_at` of any issue read, open or closed, in the server's clock. */
  readonly newest: string | undefined;
  /** When the last full read started, in the browser's clock. */
  readonly fullAt: number;
}

function newestOf(rows: readonly IssueSummary[], start: string | undefined): string | undefined {
  let newest = start;
  let newestMs = newest === undefined ? -Infinity : Date.parse(newest);
  for (const { updated_at } of rows) {
    const ms = Date.parse(updated_at);
    if (ms > newestMs) {
      newest = updated_at;
      newestMs = ms;
    }
  }
  return newest;
}

/**
 * The open issues after one read. With no update read yet, or the last full read 10 minutes old,
 * it reads every open issue. Otherwise it reads the issues updated since the newest update read,
 * less the overlap, and applies those that change something: an open one is put, a closed one
 * leaves. When nothing changed and the watermark did not move, it answers `previous` itself, so
 * nothing that reads the data draws again.
 */
export async function readOpenIssues(
  list: (query: IssueListQuery) => Promise<readonly IssueSummary[]>,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  if (previous?.newest === undefined || now - previous.fullAt >= FULL_READ_EVERY_MS) {
    const rows = await list({ open: true });
    return {
      byKey: new Map(rows.map((issue) => [issue.key, issue])),
      newest: newestOf(rows, previous?.newest),
      fullAt: now,
    };
  }
  const since = new Date(Date.parse(previous.newest) - CHANGED_OVERLAP_MS).toISOString();
  const changed = await list({ updated_since: since });
  let byKey: Map<string, IssueSummary> | undefined;
  for (const issue of changed) {
    const held = previous.byKey.get(issue.key);
    // The server can stamp two writes with one `updated_at`; each moves `last_seq`.
    const open = issue.closed_at == null;
    const same = open
      ? held?.updated_at === issue.updated_at && held.last_seq === issue.last_seq
      : held === undefined;
    if (same) continue;
    byKey ??= new Map(previous.byKey);
    if (open) byKey.set(issue.key, issue);
    else byKey.delete(issue.key);
  }
  const newest = newestOf(changed, previous.newest);
  if (byKey === undefined && newest === previous.newest) return previous;
  return { byKey: byKey ?? previous.byKey, newest, fullAt: previous.fullAt };
}

/** The store's key, under upstream's issue lists, so a write the app lands there reads the
 *  changed issues at once. No upstream code writes data into it. */
export const openIssuesKey = ["issues", "open-store"] as const;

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
