import { api } from "@/upstream/api";
import type { IssueSummary } from "@/upstream/contract";
import { type Read, useRead } from "../read";

export const CHANGED_READ_EVERY_MS = 30_000;
/** How often the store reads every open issue again, to repair what a changed read missed. */
export const FULL_READ_EVERY_MS = 600_000;
/** How far before the newest update a changed read starts. A write can commit minutes after the
 *  time it carries: the server's notes record an event 249 s older than one with a lower id. */
export const CHANGED_OVERLAP_MS = 300_000;

/** One read of the issue list, unpaged so it is one snapshot: every open issue, or every issue
 *  updated at or after a time, open or closed. */
export type IssueListQuery = { open: true } | { updated_since: string };

/** Every open issue the person can read, of every project. */
export interface OpenIssues {
  readonly byKey: ReadonlyMap<string, IssueSummary>;
  /** The newest `updated_at` of any issue read, open or closed, in the server's clock. */
  readonly newest: string | undefined;
  /** When the last full read started, in the browser's clock, which runs through a sleep. */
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

/** Reads every open issue, or only the changed ones onto `previous`. A changed read answers
 *  `previous` itself when no row changed it, so what is memoized on it keeps its result. */
export async function readOpenIssues(
  list: (query: IssueListQuery) => Promise<readonly IssueSummary[]>,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  const sinceFull = now - (previous?.fullAt ?? now);
  // A clock correction of up to one tick is not worth a full read of every open issue.
  if (
    previous?.newest === undefined ||
    sinceFull < -CHANGED_READ_EVERY_MS ||
    sinceFull >= FULL_READ_EVERY_MS
  ) {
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
    const open = issue.closed_at == null;
    // The server can stamp two writes with one `updated_at`; each moves `last_seq`.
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

/** Under upstream's issue lists, so an app write that refreshes `["issues"]` starts a read of
 *  the store at once, or once the read in flight ends; one that refreshes only narrower keys
 *  shows on the next tick. No upstream code writes data into this key. */
export const openIssuesKey = ["issues", "open-store"] as const;

/**
 * Every open issue the person can read, while a view that needs it is mounted and `enabled`.
 * React Query pauses the 30-second changed read while the tab is hidden, and reads on the
 * tab's return once the last read is 30 s old; a failed read keeps the last issues and reports
 * itself as `refreshError`.
 */
export function useOpenIssues({ enabled = true }: { enabled?: boolean } = {}): Read<OpenIssues> {
  return useRead({
    queryKey: openIssuesKey,
    queryFn: ({ client }) =>
      readOpenIssues(
        (query) => api.listIssues(query),
        client.getQueryData<OpenIssues>(openIssuesKey),
        Date.now()
      ),
    enabled,
    refetchInterval: CHANGED_READ_EVERY_MS,
  });
}
