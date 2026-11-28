import { GroupHeader } from "@legion/ui/blocks/group-header";
import { EmptyState } from "@legion/ui/blocks/states";
import { Collapsible, CollapsibleContent } from "@legion/ui/components/collapsible";
import { Text } from "@legion/ui/components/text";
import { ListTodoIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  byStatus,
  type IssueSummary,
  useHasArchitecture,
  useProject,
  useProjectIssues,
} from "@/data/issues";
import { useAddress, usePageNavigate, usePageParams, usePageSearch } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { IssueRow } from "@/parts/issue-row";
import { ReadView } from "@/parts/read-view";
import { useRecordList } from "@/parts/record-list";
import { StatusGlyph, statusLabel } from "@/parts/status";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";
import { ProjectPage as UpstreamProjectPage } from "@/upstream/views/project";
import { IssuePeek } from "./issue-peek";

/** Where a project's issues are shown: its key, the issue the peek shows, and how it moves. */
interface IssuesAddress {
  projectKey: string;
  item: string | undefined;
  /** Writes `?item=`, or removes it, in place. */
  peek: (key: string | undefined) => void;
}

/** How much of the project is done: "8 of 17 done" over a bar of the same share. */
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
        className="flex h-1.5 w-24 overflow-hidden rounded-sm bg-accent max-sm:hidden"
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
  const groups = byStatus(issues);
  const ordered = groups.flatMap((group) => group.issues);
  const peekIssue = ordered.find((issue) => issue.key === item);
  const { highlighted, highlight } = useRecordList({
    ids: ordered.map((issue) => issue.key),
    peeked: peekIssue?.key,
    onOpen: (key) => navigate(routes.issue.issue, { params: { key } }),
    onPeek: peek,
  });
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-w-0 flex-1">
        {groups.map((group) => (
          <Collapsible defaultOpen key={group.status}>
            <GroupHeader
              count={group.issues.length}
              glyph={<StatusGlyph status={group.status} />}
              title={statusLabel(group.status)}
            />
            <CollapsibleContent>
              {group.issues.map((issue) => (
                <IssueRow
                  highlighted={issue.key === highlighted}
                  issue={issue}
                  key={issue.key}
                  onHighlight={highlight}
                  showStatus={false}
                />
              ))}
            </CollapsibleContent>
          </Collapsible>
        ))}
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
        isEmpty={(rows) => rows.length === 0}
        noun="the issues"
        read={issues}
      >
        {(rows) => <IssueGroups address={address} issues={rows} />}
      </ReadView>
    </section>
  );
}

/** `/projects/:key`: the project opens on its issues. */
function ProjectOverviewPage(): ReactNode {
  const page = routes.project.overview;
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

/** `/projects/:key/issues`. */
function ProjectIssuesPage(): ReactNode {
  const page = routes.project.issues;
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

/** A project's pages: the issues are the fork's; the architecture and the documents stay
 *  upstream's until they are rebuilt. */
export function ProjectPage(): ReactNode {
  const { pathname } = useAddress();
  if (/\/(architecture|documents)\/?$/i.test(pathname)) return <UpstreamProjectPage />;
  return /\/issues\/?$/i.test(pathname) ? <ProjectIssuesPage /> : <ProjectOverviewPage />;
}
