import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { Text } from "@legion/ui/components/text";
import { KanbanIcon, ListIcon, Settings2Icon } from "lucide-react";
import { type ReactNode, Suspense } from "react";

import { useIssueViewKey, useUpstreamTableKeys } from "@/commands/upstream-table-keys";
import { useProjectWaitingOnYou } from "@/data/inbox/reads";
import { type IssueSummary, useHasArchitecture, useProject, useProjectIssues } from "@/data/issues";
import { useUserPreference } from "@/data/preferences";
import type { Read } from "@/data/read";
import { lazyNamed } from "@/loading/lazy-named";
import { usePageParams } from "@/navigation/hooks";
import { PageLink, Redirect } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { NeedsYouMark } from "@/parts/needs-you";
import { ReadView } from "@/parts/read-view";
import { HeaderButton, ViewHeader, type ViewTab } from "@/parts/view-header";
import { MD_VIEWPORT_QUERY, useDocumentTitle, useMediaQuery } from "@/upstream/shell";
import { IssueBoard, IssueFilters } from "@/upstream/views/project/board";
import { DocumentList } from "@/upstream/views/project/documents";
import { IssuesTable } from "@/upstream/widgets/issues-table";

const NotFound = lazyNamed(() => import("@/features/not-found"), "NotFound");
// The architecture is drawn by a graph of its own, so only the tab that shows it loads it.
const ArchitecturePage = lazyNamed(
  () => import("@/upstream/views/project/architecture"),
  "ArchitecturePage"
);

/** The project's pages: each tab, and the bare path, which opens one of them. */
type ProjectPageRoute =
  | typeof routes.project.overview
  | typeof routes.project.architecture
  | typeof routes.project.issues
  | typeof routes.project.documents;

type ProjectTab = "architecture" | "issues" | "documents";

type IssueView = "list" | "board";

/** How much of the project is done: "8 of 17 done" beside a bar of the same share. Below 768 px
 *  the words show alone, so the header keeps room for its title. */
function Progress({ issues }: { issues: readonly IssueSummary[] }): ReactNode {
  const done = issues.filter((issue) => issue.status === "done").length;
  const total = issues.length;
  const share = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span
        aria-label={`${done} of ${total} done`}
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="flex h-1.5 w-24 overflow-hidden bg-track max-md:hidden"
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

/** What waits on the reader in this project, as a link to the Inbox; nothing at zero. Below
 *  768 px its words are read, not shown. */
function BlockedOnYou({ project }: { project: string }): ReactNode {
  const count = useProjectWaitingOnYou(project);
  if (count === 0) return null;
  return (
    <Button
      aria-label={`Blocked on you · ${count}`}
      data-hit-area
      render={<PageLink page={routes.inbox.home} />}
      size="sm"
      variant="ghost"
    >
      <span className="max-md:hidden">Blocked on you</span>
      <NeedsYouMark count={count} />
    </Button>
  );
}

/** The List or the Board, as a pair of pressed buttons; `v` toggles them. */
function ViewSwitch({
  view,
  onChange,
}: {
  view: IssueView;
  onChange: (view: IssueView) => void;
}): ReactNode {
  return (
    <fieldset className="flex shrink-0 items-center gap-0.5">
      <legend className="sr-only">Issue view</legend>
      <HeaderButton
        aria-pressed={view === "list"}
        icon={ListIcon}
        label="List"
        onClick={() => onChange("list")}
        variant={view === "list" ? "secondary" : "ghost"}
      />
      <HeaderButton
        aria-pressed={view === "board"}
        icon={KanbanIcon}
        label="Board"
        onClick={() => onChange("board")}
        variant={view === "board" ? "secondary" : "ghost"}
      />
    </fieldset>
  );
}

/** The board's two choices: Icebox and Done as full columns, and lanes by priority. */
function BoardDisplay({
  edges,
  lanes,
  onEdges,
  onLanes,
}: {
  edges: boolean;
  lanes: boolean;
  onEdges: (shown: boolean) => void;
  onLanes: (shown: boolean) => void;
}): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<HeaderButton icon={Settings2Icon} label="Display" />} />
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Board</DropdownMenuLabel>
          <DropdownMenuCheckboxItem checked={edges} onCheckedChange={onEdges}>
            Show Icebox & Done
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={lanes} onCheckedChange={onLanes}>
            Show lanes
          </DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The scrolling box each tab's body stands in, named by its tab. */
function Body({
  label,
  slot,
  children,
}: {
  label: string;
  slot: string;
  children: ReactNode;
}): ReactNode {
  return (
    <section
      aria-label={label}
      className="min-h-0 flex-1 overflow-y-auto px-gutter py-3"
      data-slot={slot}
    >
      {children}
    </section>
  );
}

/** The project's issues: upstream's Issues table, or its filters over its board. */
function Issues({
  project,
  view,
  edges,
  lanes,
}: {
  project: string;
  view: IssueView;
  edges: boolean;
  lanes: boolean;
}): ReactNode {
  useUpstreamTableKeys();
  return (
    <Body label="Issues" slot="project-issues">
      {view === "list" ? (
        <IssuesTable key={project} listing={{ project }} />
      ) : (
        <>
          <IssueFilters key={project} project={project} />
          {/* Keyed by the project, as upstream's page keys it: a refused move names its own
              project's issue, so another project's board is drawn with none of it. */}
          <IssueBoard key={`board:${project}`} lanes={lanes} project={project} showEdges={edges} />
        </>
      )}
    </Body>
  );
}

/** The tabs, Architecture first while the project has a source, or while that read failed, so
 *  a failed read never hides it. */
function projectTabs(
  key: string,
  tab: ProjectTab | undefined,
  architecture: Read<boolean>
): ViewTab[] {
  const shows =
    architecture.state === "error" || (architecture.state === "ready" && architecture.data);
  const link = (label: string, page: ProjectPageRoute, id: ProjectTab): ViewTab => ({
    label,
    link: <PageLink page={page} params={{ key }} />,
    current: tab === id,
  });
  return [
    ...(shows ? [link("Architecture", routes.project.architecture, "architecture")] : []),
    link("Issues", routes.project.issues, "issues"),
    link("Documents", routes.project.documents, "documents"),
  ];
}

/** A found project: its header on every tab, then the tab's body. The bare path opens on
 *  Architecture when the project has a source, else on Issues with the address's filters. */
function ProjectView({
  projectKey: key,
  name,
  tab,
}: {
  projectKey: string;
  name: string;
  tab: ProjectTab | undefined;
}): ReactNode {
  const architecture = useHasArchitecture(key);
  const issues = useProjectIssues(key);
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  const [view, setView] = useUserPreference<IssueView>(
    "project.issue-view",
    (stored) => (stored === "board" ? "board" : "list"),
    (picked) => picked
  );
  const [edges, setEdges] = useUserPreference(
    "project.board-edges",
    (stored) => stored === "shown",
    (shown) => (shown ? "shown" : "hidden")
  );
  const [lanes, setLanes] = useUserPreference(
    "project.board-lanes",
    (stored) => stored === "shown",
    (shown) => (shown ? "shown" : "hidden")
  );
  useIssueViewKey(() => setView(view === "list" ? "board" : "list"));
  // Until the source read answers, the bare path and Architecture draw no tab's body.
  const opens = tab === undefined || tab === "architecture";
  if (opens && architecture.state === "ready") {
    if (tab === undefined && architecture.data) {
      return <Redirect page={routes.project.architecture} params={{ key }} />;
    }
    if (tab === undefined) {
      return <Redirect keepSearch page={routes.project.issues} params={{ key }} />;
    }
    if (!architecture.data) return <NotFoundPage />;
  }
  const header = (
    <ViewHeader
      end={
        <>
          <Badge
            data-hit-area
            render={<PageLink page={routes.project.issues} params={{ key }} />}
            variant="muted"
          >
            {key}
          </Badge>
          <BlockedOnYou project={key} />
          {issues.state === "ready" ? <Progress issues={issues.data} /> : null}
          {tab === "issues" ? <ViewSwitch onChange={setView} view={view} /> : null}
          {tab === "issues" && view === "board" ? (
            <BoardDisplay edges={edges} lanes={lanes} onEdges={setEdges} onLanes={setLanes} />
          ) : null}
        </>
      }
      tabs={projectTabs(key, tab, architecture)}
      tabsBelow={!wide}
      title={name}
    />
  );
  return (
    <section aria-label={name} className="flex min-h-0 flex-1 flex-col">
      {header}
      {tab === "issues" ? <Issues edges={edges} lanes={lanes} project={key} view={view} /> : null}
      {tab === "documents" ? (
        <Body label="Documents" slot="project-documents">
          <DocumentList project={key} />
        </Body>
      ) : null}
      {opens ? (
        <ReadView noun="this project's architecture sources" read={architecture}>
          {() => (
            <Body label="Architecture" slot="project-architecture">
              <Suspense fallback={null}>
                <ArchitecturePage project={key} />
              </Suspense>
            </Body>
          )}
        </ReadView>
      ) : null}
    </section>
  );
}

/** An address that names no page. */
function NotFoundPage(): ReactNode {
  return (
    <Suspense fallback={null}>
      <NotFound />
    </Suspense>
  );
}

/**
 * `/projects/:key` and its tabs, Architecture, Issues and Documents, under one header: the
 * project's name, its key, what in it waits on the reader and how much of it is done. An unknown
 * project is not found.
 */
export function ProjectPage({
  page,
  tab,
}: {
  page: ProjectPageRoute;
  /** The tab the address names; none at the bare path. */
  tab?: ProjectTab;
}): ReactNode {
  const { key } = usePageParams(page);
  const project = useProject(key);
  const found = project.state === "ready" ? project.data : undefined;
  useDocumentTitle(found === undefined ? `${key} · Dispatch` : `${key} · ${found.name} · Dispatch`);
  if (project.state === "ready" && found === undefined) return <NotFoundPage />;
  if (found !== undefined) return <ProjectView name={found.name} projectKey={key} tab={tab} />;
  return (
    <section aria-label={key} className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title={key} />
      <ReadView noun="this project" one read={project}>
        {() => null}
      </ReadView>
    </section>
  );
}
