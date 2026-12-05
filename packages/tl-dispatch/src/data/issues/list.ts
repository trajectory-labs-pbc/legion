import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import type { Read, ShownFault } from "../read";
import { failedTogether } from "../read-join";
import { useSession } from "../session";
import type { IssueSummary } from "./fields";
import { issueProjectsQuery, useOpenIssues, usePinnedIssueKeys } from "./reads";

export interface IssuesContext {
  /** None until the session is read. */
  readonly me: string | undefined;
  readonly pinned: ReadonlySet<string> | undefined;
  readonly projects: ReadonlyMap<string, string> | undefined;
  readonly projectName: (key: string) => string;
}

export interface IssuesSource {
  /** `now` is when the open issues last answered, so the rows' ages hold between answers. */
  readonly read: Read<{ rows: readonly IssueSummary[]; now: number }>;
  readonly context: IssuesContext;
  readonly refreshFault: ShownFault | undefined;
}

const NO_ISSUES: readonly IssueSummary[] = [];

const namesOf = (projects: readonly { key: string; name: string }[]) =>
  new Map(projects.map((project) => [project.key, project.name]));

export function useIssuesSource({
  filters,
}: {
  filters: { readonly pinned: readonly string[] };
}): IssuesSource {
  const store = useOpenIssues();
  const session = useSession();
  // The sidebar reads the pins whatever the view. They count here only under the pinned filter,
  // so a move to Pinned waits for them and a view without it never fails on them.
  const pins = usePinnedIssueKeys({ enabled: true });
  const projects = useQuery({ ...issueProjectsQuery(), select: namesOf }).data;
  const byKey = store.state === "ready" ? store.data.byKey : undefined;
  const rows = useMemo(() => (byKey === undefined ? NO_ISSUES : [...byKey.values()]), [byKey]);
  const me = session.state === "ready" ? session.data.login : undefined;
  const pinned = pins.state === "ready" ? pins.data : undefined;
  const context = useMemo(
    () => ({ me, pinned, projects, projectName: (key: string) => projects?.get(key) ?? key }),
    [me, pinned, projects]
  );
  const refreshFault = store.state === "ready" ? store.refreshFault : undefined;
  const byPins = filters.pinned.length > 0;
  const reads: readonly Read<unknown>[] = byPins ? [store, session, pins] : [store, session];
  const failed = failedTogether(reads);
  if (failed !== undefined) return { read: failed, context, refreshFault };
  if (store.state !== "ready" || session.state !== "ready" || (byPins && pins.state !== "ready")) {
    return { read: { state: "loading" }, context, refreshFault };
  }
  return {
    read: {
      state: "ready",
      data: { rows, now: store.updatedAt ?? store.data.fullAt },
      refreshError: store.refreshError,
    },
    context,
    refreshFault,
  };
}
