import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import { api } from "@/upstream/api";
import type { IssueSummary } from "@/upstream/contract";
import { type Read, refusalOf, useRead } from "../read";
import type { ShownFault } from "../read-failure";
import { CHANGED_READ_EVERY_MS, type OpenIssues, readOpenIssues } from "./store";

/** Under upstream's issue lists, so an app write or a live event whose refresh of `["issues"]`
 *  reaches this key starts a read of the store at once, or once the read in flight ends; one that
 *  refreshes only narrower keys shows on the next tick. No upstream code writes data into this
 *  key. */
export const openIssuesKey = ["issues", "open-store"] as const;

/**
 * Every open issue the person can read, while a view that needs it is mounted and `enabled`.
 * React Query pauses the tick while the tab is hidden, and reads on the tab's return once the
 * store is stale.
 */
export function useOpenIssues({ enabled = true }: { enabled?: boolean } = {}): Read<OpenIssues> {
  return useRead({
    queryKey: openIssuesKey,
    queryFn: ({ client, queryKey }) =>
      readOpenIssues(
        (query) => api.listIssues(query),
        client.getQueryData<OpenIssues>(queryKey),
        Date.now()
      ),
    enabled,
    refetchInterval: CHANGED_READ_EVERY_MS,
  });
}

/**
 * The store's failed refresh under the issues it keeps, with its Retry while a second read can
 * help; none while the last read answered.
 */
export function useOpenIssuesRefreshFault(read: Read<OpenIssues>): ShownFault | undefined {
  const client = useQueryClient();
  const retrying = useIsFetching({ queryKey: openIssuesKey, exact: true }) > 0;
  if (read.state !== "ready" || read.refreshError === undefined) return undefined;
  const refusal = refusalOf(read.refreshError);
  if (refusal !== undefined) return { refusal, retrying, refresh: true };
  return {
    retrying,
    retry: () => void client.refetchQueries({ queryKey: openIssuesKey, exact: true }),
    refresh: true,
  };
}

/** The issues the reader pinned: the sidebar's read, which this key shares. */
export const pinnedIssuesQuery = () => ({
  queryKey: ["issues", "pinned"],
  queryFn: () => api.listIssues({ pinned: true }),
});

const keysOf = (rows: readonly IssueSummary[]): ReadonlySet<string> =>
  new Set(rows.map((row) => row.key));

/** The keys of the issues the reader pinned, while `enabled`. */
export function usePinnedIssueKeys({ enabled }: { enabled: boolean }): Read<ReadonlySet<string>> {
  return useRead({ ...pinnedIssuesQuery(), enabled }, { select: keysOf });
}
