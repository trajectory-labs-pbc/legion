import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { ListTodoIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CommandButton } from "@/commands/command-button";
import {
  byStatus,
  type IssueSummary,
  useHasArchitecture,
  useProject,
  useProjectIssues,
} from "@/data/issues";
import { usePageNavigate, usePageParams, usePageSearch } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useFoldGroups } from "@/parts/fold-group";
import { IssueRow, useKeyColumn } from "@/parts/issue-row";
import { ReadView } from "@/parts/read-view";
import { useRecordList } from "@/parts/record-list";
import { StatusGlyph, statusLabel } from "@/parts/status";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";
import { IssuePeek } from "./issue-peek";

/** Where a project's issues are shown: its key, the issue the peek shows, and how it moves. */
interface IssuesAddress {
  projectKey: string;
  item: string | undefined;
  /** Writes `?item=`, or removes it, in place. */
  peek: (key: string | undefined) => void;
}

/** How much of the project is done: "8 of 17 done" beside a bar of the same share. Both show at
 *  every width; below 640 px the bar is half as wide, so the header keeps room for its tabs. */
function Progress({ issues }: { issues: readonly IssueSummary[] }): ReactNode {
  const done = issues.filter((issue) => issue.status === "done").length;
  const total = issues.length;
  const share = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <span className="flex items-center gap-2">
      <span
        aria-label={`${done} of ${total} done`}
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="flex h-1.5 w-24 overflow-hidden bg-track max-sm:w-12"
        role="progressbar"
      >
        <span className="block bg-foreground" style={{ width: `${share}%` }} />
      </span>
      <Text className="tabular-nums" size="caption" tone="muted">
        {done} of {total} done
      </Text>
    </span>
  );
}

/** The issues in groups by status, each under its sticky header, with the peek at the right. */
function IssueGroups({
  issues,
  address: { item, peek },
}: {
  issues: IssueSummary[];
  address: IssuesAddress;
}): ReactNode {
  const navigate = usePageNavigate();
  const peekIssue = issues.find((issue) => issue.key === item);
  const folds = useFoldGroups(
    "project-issues.status",
    byStatus(issues).map((group) => ({
      key: group.status,
      count: group.issues.length,
      glyph: <StatusGlyph status={group.status} />,
      // A new issue starts in Triage, so only that group creates one (LR7).
      end:
        group.status === "triage" ? (
          <CommandButton commandId="global.create" label="New issue" size="icon-xs" />
        ) : undefined,
      title: statusLabel(group.status),
      rows: group.issues,
    })),
    (issue) => issue.key,
    item
  );
  const keys = folds.walk.map((issue) => issue.key);
  const { listRef, keyWidth } = useKeyColumn(keys);
  const { highlighted, highlight } = useRecordList({
    ids: keys,
    peeked: peekIssue?.key,
    onOpen: (key) => navigate(routes.issue.issue, { params: { key } }),
    onPeek: peek,
  });
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto" ref={listRef}>
        <ListView
          aria-label="Issues"
          groups={folds.draw((issue) => (
            <IssueRow
              current={issue.key === peekIssue?.key}
              highlighted={issue.key === highlighted}
              issue={issue}
              keyWidth={keyWidth}
              onHighlight={highlight}
              showStatus={false}
            />
          ))}
        />
      </div>
      {peekIssue === undefined ? null : <IssuePeek issue={peekIssue} />}
    </div>
  );
}

/** A project's issues: its header with its progress, then the issues grouped by status. */
function ProjectIssues({ address }: { address: IssuesAddress }): ReactNode {
  const key = address.projectKey;
  const project = useProject(key);
  const issues = useProjectIssues(key);
  const hasArchitecture = useHasArchitecture(key);
  const name = project.state === "ready" ? (project.data?.name ?? key) : key;
  useDocumentTitle(`${name} · Dispatch`);
  const tabs = [
    {
      label: "Issues",
      link: <PageLink page={routes.project.issues} params={{ key }} />,
      current: true,
    },
    {
      label: "Documents",
      link: <PageLink page={routes.project.documents} params={{ key }} />,
      current: false,
    },
    ...(hasArchitecture
      ? [
          {
            label: "Architecture",
            link: <PageLink page={routes.project.architecture} params={{ key }} />,
            current: false,
          },
        ]
      : []),
  ];
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        count={issues.state === "ready" ? issues.data.length : undefined}
        end={issues.state === "ready" ? <Progress issues={issues.data} /> : undefined}
        tabs={tabs}
        title={name}
      />
      <ReadView
        empty={
          <EmptyState
            description="An issue filed in this project shows here, by its status."
            icon={<ListTodoIcon />}
            title="No issues yet"
          />
        }
        grouped
        isEmpty={(rows) => rows.length === 0}
        noun="the issues"
        read={issues}
      >
        {(rows) => <IssueGroups address={address} issues={rows} />}
      </ReadView>
    </section>
  );
}

/** `/projects/:key`, where the project opens, and `/projects/:key/issues`: its issues, with the
 *  peek in `?item=`. */
export function ProjectIssuesPage({
  page,
}: {
  page: typeof routes.project.overview | typeof routes.project.issues;
}): ReactNode {
  const { key } = usePageParams(page);
  const { item } = usePageSearch(page);
  const navigate = usePageNavigate();
  const peek = (id: string | undefined) =>
    navigate(page, {
      params: { key },
      search: id === undefined ? {} : { item: id },
      replace: true,
    });
  return <ProjectIssues address={{ projectKey: key, item, peek }} />;
}
