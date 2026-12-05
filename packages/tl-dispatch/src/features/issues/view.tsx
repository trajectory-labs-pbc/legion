import { EmptyState } from "@legion/ui/blocks/states";
import { Alert, AlertAction, AlertTitle } from "@legion/ui/ui/alert";
import { Button } from "@legion/ui/ui/button";
import { type ReactNode, useCallback, useMemo } from "react";

import { CommandButton } from "@/commands/command-button";
import { IssuesIcon } from "@/commands/icons";
import type { IssueSummary } from "@/data/issues/fields";
import { useIssuesSource, useProjectNames } from "@/data/issues/list";
import { ReadFailure } from "@/data/read-failure";
import { usePageNavigate, usePageSearchAll } from "@/navigation/hooks";
import { PageLink, Redirect } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";
import {
  type IssuesAddress,
  issuesSearch,
  orderOf,
  readIssuesAddress,
  shownGrouping,
  unknownValues,
  VIEW_DEFAULTS,
  viewAddress,
  viewFiltersShown,
} from "./address";
import { useIssuesBar } from "./bar";
import { filteredIssues, issuesFilters } from "./filters";
import { groupIssues } from "./groups";
import { IssueGroups, useIssueBands } from "./list";
import { IssuesListBoundary, useHeldIssues } from "./list-states";

const NO_ROWS: readonly IssueSummary[] = [];

/** Why the list is empty: the view holds no open issue, or the filters keep none (ES1, ES2). */
function IssuesEmpty({ address }: { address: IssuesAddress }): ReactNode {
  return viewFiltersShown(address) ? (
    <EmptyState
      description={`${VIEW_DEFAULTS[address.view].label} holds no open issue.`}
      icon={<IssuesIcon />}
      title="No open issues"
    />
  ) : (
    <EmptyState
      action={<CommandButton commandId="issues-bar.clear-filters" size="sm" />}
      description="No open issue matches these filters."
      icon={<IssuesIcon />}
      title="No matching issues"
    />
  );
}

/** The address's values the page does not know, with a way back to the view's own address. */
function UnknownValues({
  address,
  values,
}: {
  address: IssuesAddress;
  values: readonly string[];
}): ReactNode {
  return (
    <div className="px-3 pt-3">
      <Alert size="compact" variant="warning">
        <AlertTitle>{`This address names ${values.join(", ")}, which Dispatch does not know.`}</AlertTitle>
        <AlertAction>
          <Button
            render={
              <PageLink
                page={routes.issues.list}
                replace
                search={issuesSearch(viewAddress(address.view))}
              />
            }
            size="sm"
            variant="outline"
          >
            Reset view
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
}

/** The list of one address: its header, chips, notices and grouped rows. */
function IssuesList({ address }: { address: IssuesAddress }): ReactNode {
  const navigate = usePageNavigate();
  const write = useCallback(
    (next: IssuesAddress) =>
      navigate(routes.issues.list, { search: issuesSearch(next), replace: true }),
    [navigate]
  );
  const { source, refreshFault } = useIssuesSource({ enabled: true, pinned: address.pinned });
  const names = useProjectNames();
  const projectName = useCallback((key: string) => names?.get(key) ?? key, [names]);
  const ready = source.state === "ready" ? source.data : undefined;
  const me = ready?.me ?? "";
  const pins = ready?.pinned;
  const filters = useMemo(
    () => issuesFilters({ me, pinned: pins, projectName }),
    [me, pins, projectName]
  );
  const all = ready?.issues ?? NO_ROWS;
  const rows = useMemo(() => filteredIssues(all, address, filters), [all, address, filters]);
  const grouping = shownGrouping(address);
  const groups = useMemo(
    () => groupIssues(rows, grouping, orderOf(address), { me, projectName }),
    [rows, grouping, address, me, projectName]
  );
  const bands = useIssueBands(groups);
  const bar = useIssuesBar({ address, filters, rows: all, write });
  const held = useHeldIssues(source);
  const unknown = unknownValues(address, names === undefined ? undefined : new Set(names.keys()));
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        controls={bar.controls}
        count={ready === undefined ? undefined : rows.length}
        title={VIEW_DEFAULTS[address.view].label}
      />
      {bar.chips}
      {unknown.length === 0 ? null : <UnknownValues address={address} values={unknown} />}
      {refreshFault === undefined ? null : (
        <div className="px-3 pt-3">
          <ReadFailure fault={refreshFault} noun="the issues" />
        </div>
      )}
      <div className="min-h-0 flex-1 scroll-pt-list-row-1 overflow-y-auto">
        <IssuesListBoundary
          empty={
            ready !== undefined && rows.length === 0 ? <IssuesEmpty address={address} /> : null
          }
          read={held}
        >
          {ready === undefined ? null : (
            <IssueGroups
              bands={bands}
              grouping={grouping}
              now={new Date(ready.now)}
              projectName={projectName}
            />
          )}
        </IssuesListBoundary>
      </div>
    </section>
  );
}

/**
 * The Issues page, which the New Issues flag draws: the open issues of every project, as one
 * list. A bare address opens Assigned to me; every other address is the whole view (R4).
 */
export function IssuesView(): ReactNode {
  useDocumentTitle("Issues · Dispatch");
  const all = usePageSearchAll(routes.issues.list);
  const address = useMemo(() => readIssuesAddress(all), [all]);
  if (address === undefined) {
    return <Redirect page={routes.issues.list} search={issuesSearch(viewAddress("mine"))} />;
  }
  return <IssuesList address={address} />;
}
