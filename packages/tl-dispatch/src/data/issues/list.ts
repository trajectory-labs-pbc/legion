import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import type { Read, ShownFault } from "../read";
import { failedTogether } from "../read-join";
import { useSession } from "../session";
import type { IssueSummary } from "./fields";
import { issueProjectsQuery, useOpenIssues, usePinnedIssueKeys } from "./reads";

/** What the Issues page lists from. */
export interface IssuesSource {
  readonly issues: readonly IssueSummary[];
  /** The reader's login, which `assignee=me` names. */
  readonly me: string;
  /** The keys of the reader's pinned issues; none until read. */
  readonly pinned: ReadonlySet<string> | undefined;
  /** The instant the rows' ages count to: when the open issues last answered, so it holds
   *  between answers. */
  readonly now: number;
}

const NO_ISSUES: readonly IssueSummary[] = [];

/**
 * The open issues, the reader and their pinned keys. The pins are the sidebar's read, so they are
 * read whatever the view, and count only when it filters by them (`pinned`), so a move to Pinned
 * keeps the rows. A failure of a read that counts is the list's; a failed refresh of the store
 * keeps the issues and comes back as `refreshFault`.
 */
export function useIssuesSource({ pinned }: { pinned: boolean }): {
  source: Read<IssuesSource>;
  refreshFault: ShownFault | undefined;
} {
  const store = useOpenIssues();
  const session = useSession();
  const pins = usePinnedIssueKeys({ enabled: true });
  const byKey = store.state === "ready" ? store.data.byKey : undefined;
  const issues = useMemo(() => (byKey === undefined ? NO_ISSUES : [...byKey.values()]), [byKey]);
  const refreshFault = store.state === "ready" ? store.refreshFault : undefined;
  const reads: readonly Read<unknown>[] = pinned ? [store, session, pins] : [store, session];
  const failed = failedTogether(reads);
  if (failed !== undefined) return { source: failed, refreshFault };
  if (store.state !== "ready" || session.state !== "ready" || (pinned && pins.state !== "ready")) {
    return { source: { state: "loading" }, refreshFault };
  }
  const source: Read<IssuesSource> = {
    state: "ready",
    data: {
      issues,
      me: session.data.login,
      pinned: pins.state === "ready" ? pins.data : undefined,
      now: store.updatedAt ?? store.data.fullAt,
    },
    refreshError: store.refreshError,
  };
  return { source, refreshFault };
}

const namesOf = (projects: readonly { key: string; name: string }[]) =>
  new Map(projects.map((project) => [project.key, project.name]));

/** Each project's name by its key, once the projects are read: the sidebar's read. */
export function useProjectNames(): ReadonlyMap<string, string> | undefined {
  return useQuery({ ...issueProjectsQuery(), select: namesOf }).data;
}
