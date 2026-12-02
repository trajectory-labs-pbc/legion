import { useQueryClient } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { IssueSummary } from "@/upstream/contract";
import { type Read, useRead } from "../read";

/** The most issues one page of `GET /api/v1/issues` answers. */
export const ISSUE_PAGE_SIZE = 250;
/** How often the store reads the issues that changed, while the tab shows. */
export const CHANGED_READ_EVERY_MS = 30_000;
/** How often the store reads every open issue again: it repairs a change the changed read missed. */
export const FULL_READ_EVERY_MS = 600_000;
/** How far before the newest update a changed read starts, so a write in the same second is read. */
export const CHANGED_OVERLAP_MS = 5_000;

/** One page's query: every open issue, or every issue changed since a time, open or not. */
export type IssuePageQuery =
  | { open: true; limit: number; offset: number; updated_since?: undefined }
  | { updated_since: string; limit: number; offset: number; open?: undefined };

export type IssuePage = (query: IssuePageQuery) => Promise<readonly IssueSummary[]>;

/** Every open issue the person can read, of every project. */
export interface OpenIssues {
  readonly byKey: ReadonlyMap<string, IssueSummary>;
  /** When the last full read started. */
  readonly fullAt: number;
}

const isOpen = (issue: IssueSummary) => issue.status !== "done";

/** Reads every page of a query: a page shorter than a full one is the last. */
async function readPages(
  page: IssuePage,
  query: { open: true } | { updated_since: string }
): Promise<IssueSummary[]> {
  const rows: IssueSummary[] = [];
  for (let offset = 0; ; offset += ISSUE_PAGE_SIZE) {
    const answer = await page({ ...query, limit: ISSUE_PAGE_SIZE, offset });
    rows.push(...answer);
    if (answer.length < ISSUE_PAGE_SIZE) return rows;
  }
}

/** The newest update the store holds, or the last full read's start when it holds none. */
function newestUpdate(issues: OpenIssues): number {
  let newest = Number.NEGATIVE_INFINITY;
  for (const issue of issues.byKey.values())
    newest = Math.max(newest, Date.parse(issue.updated_at));
  return Number.isFinite(newest) ? newest : issues.fullAt;
}

/**
 * The open issues after one read. With none held yet, or the last full read 10 minutes old, it
 * reads every open issue. Otherwise it reads the issues changed since the newest update it
 * holds, open or not, and applies them: an open one is put, one now `done` leaves. With no change
 * it answers `previous` itself.
 */
export async function readOpenIssues(
  page: IssuePage,
  previous: OpenIssues | undefined,
  now: number
): Promise<OpenIssues> {
  if (previous === undefined || now - previous.fullAt >= FULL_READ_EVERY_MS) {
    const rows = await readPages(page, { open: true });
    return { byKey: new Map(rows.filter(isOpen).map((issue) => [issue.key, issue])), fullAt: now };
  }
  const since = new Date(newestUpdate(previous) - CHANGED_OVERLAP_MS).toISOString();
  const changed = await readPages(page, { updated_since: since });
  if (changed.length === 0) return previous;
  const byKey = new Map(previous.byKey);
  for (const issue of changed) {
    if (isOpen(issue)) byKey.set(issue.key, issue);
    else byKey.delete(issue.key);
  }
  return { byKey, fullAt: previous.fullAt };
}

/** The store's key; no upstream read uses it, so no upstream event refetches it. */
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
