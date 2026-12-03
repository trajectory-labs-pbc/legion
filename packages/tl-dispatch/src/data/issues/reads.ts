import { api } from "@/upstream/api";
import { type Read, useRead } from "../read";
import { CHANGED_READ_EVERY_MS, type ListIssues, type OpenIssues, readOpenIssues } from "./store";

/** Under upstream's issue lists, so an app write that refreshes `["issues"]` starts a read of
 *  the store at once, or once the read in flight ends; one that refreshes only narrower keys
 *  shows on the next tick. No upstream code writes data into this key. */
export const openIssuesKey = ["issues", "open-store"] as const;

const listIssues: ListIssues = (query) => api.listIssues(query);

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
      readOpenIssues(listIssues, client.getQueryData<OpenIssues>(openIssuesKey), Date.now()),
    enabled,
    refetchInterval: CHANGED_READ_EVERY_MS,
  });
}
