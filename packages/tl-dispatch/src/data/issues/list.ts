import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { projectsQuery } from "@/upstream/queries";
import type { Read } from "../read";
import { failedTogether } from "../read-join";
import { useSession } from "../session";
import type { IssueSummary } from "./fields";
import { useOpenIssues, useOpenIssuesRefreshFault, usePinnedIssueKeys } from "./reads";

/** What the Issues page lists from. */
export interface IssuesSource {
  readonly issues: readonly IssueSummary[];
  /** The reader's login, which `assignee=me` names. */
  readonly me: string;
  /** The keys of the reader's pinned issues; none until read. */
  readonly pinned: ReadonlySet<string> | undefined;
  /** The instant the rows' ages count to. */
  readonly now: number;
}

const NO_ISSUES: readonly IssueSummary[] = [];

/**
 * The open issues, the reader and their pinned keys, read while `enabled`. The pins are the
 * sidebar's read, so they are read whatever the view, and count only when it filters by them
 * (`pinned`), so a move to Pinned keeps the rows. A failure of a read that counts is the list's;
 * a failed refresh of the store keeps the issues and comes back as `refreshFault`.
 */
export function useIssuesSource({ enabled, pinned }: { enabled: boolean; pinned: boolean }) {
  const store = useOpenIssues({ enabled });
  const refreshFault = useOpenIssuesRefreshFault(store);
  const session = useSession();
  const pins = usePinnedIssueKeys({ enabled });
  const byKey = store.state === "ready" ? store.data.byKey : undefined;
  const issues = useMemo(() => (byKey === undefined ? NO_ISSUES : [...byKey.values()]), [byKey]);
  const reads: readonly Read<unknown>[] = pinned ? [store, session, pins] : [store, session];
  const failed = failedTogether(reads);
  let source: Read<IssuesSource>;
  if (failed !== undefined) source = failed;
  else if (store.state !== "ready" || session.state !== "ready") source = { state: "loading" };
  else if (pinned && pins.state !== "ready") source = { state: "loading" };
  else {
    source = {
      state: "ready",
      data: {
        issues,
        me: session.data.login,
        pinned: pins.state === "ready" ? pins.data : undefined,
        now: Date.now(),
      },
      refreshError: store.refreshError,
    };
  }
  return { source, refreshFault };
}

const namesOf = (projects: readonly { key: string; name: string }[]) =>
  new Map(projects.map((project) => [project.key, project.name]));

/** Each project's name by its key, once the projects are read: the sidebar's read. */
export function useProjectNames(): ReadonlyMap<string, string> | undefined {
  return useQuery({ ...projectsQuery(), select: namesOf }).data;
}
