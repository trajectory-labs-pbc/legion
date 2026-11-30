import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordTitle } from "@legion/ui/blocks/record-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { FoldMark } from "@legion/ui/components/fold-mark";
import { ScrollBody } from "@legion/ui/components/scroll-body";
import { Text } from "@legion/ui/components/text";
import { textBoxClass } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useMemo, useState } from "react";

import { useUpstreamTableKeys } from "@/commands/upstream-table-keys";
import {
  ISSUE_TITLE_MAX,
  ownerOf,
  type PriorityItem,
  selectIssues,
  textWriteLabel,
  usePrioritiesPage,
  usePriorityWork,
  usePriorityWrites,
} from "@/data/priority-list";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { usePageParams } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { Markdown } from "@/parts/markdown";
import { PageFailure } from "@/parts/read-view";
import { PriorityBreadcrumb } from "@/parts/refs";
import { useDocumentTitle } from "@/upstream/shell";
import { InPlaceField } from "@/upstream/widgets/in-place-field";
import { IssuesTable } from "@/upstream/widgets/issues-table";
import { PriorityDescription } from "@/upstream/widgets/priority-description";
import { PriorityMargin } from "@/upstream/widgets/priority-margin";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";

/** What a reader reads where no description is written, as upstream's description says. */
const NONE_WRITTEN = "No description is written.";
/** Upstream's line under a description the server's parser does not take whole. */
const NOT_MARKDOWN =
  "Dispatch cannot read this description as markdown, so it cannot be edited on this page.";

/** The address prefix the work under the priority keeps its view under, as upstream's page. */
const WORK_PREFIX = "w";

/** The work table's stored layout, upstream's page's (`PriorityPage.tsx`, `WORK_LAYOUT`): the
 *  issue, its title, its status and its project, under its own key, so a layout a reader kept
 *  there stays theirs. */
const WORK_LAYOUT = {
  key: "priority-page-work",
  opens: ["key", "title", "status", "project"],
  pins: ["select", "key", "title"],
  rowActions: false,
  widths: {
    key: { fit: true },
    project: { fit: true },
    status: { fit: true },
  },
  wrapTitles: true,
  statusLegend: true,
} as const;

/** The page's bar: the breadcrumb, whose "Priorities" is the way back on every state. */
const HEADER = <RecordHeader breadcrumb={<PriorityBreadcrumb />} />;

/** The page's frame: the bar over what the page shows. */
function Frame({ label, children }: { label: string; children: ReactNode }): ReactNode {
  return (
    <section
      aria-label={label}
      className="flex min-h-0 flex-1 flex-col"
      data-testid="priority-page"
    >
      {HEADER}
      {children}
    </section>
  );
}

/**
 * `/priorities/:id`: one priority, edited where it is read. Keyed by the priority, so going from
 * one priority's page to another's draws the page afresh, each field from its own priority's text,
 * as upstream's page does.
 */
export function PriorityPage(): ReactNode {
  const { id } = usePageParams(routes.priorities.priority);
  return <PriorityView id={id} key={id} />;
}

/** The page of the priority `id`: its read, and the priority drawn once the read holds it. */
function PriorityView({ id }: { id: string }): ReactNode {
  const read = usePrioritiesPage();
  // The keys the work table's rows are walked with, as on a project's Issues tab.
  useUpstreamTableKeys();
  const items = read.state === "ready" ? read.data.items : undefined;
  const item = items?.find((candidate) => candidate.priority.id === id);
  useDocumentTitle(`${item?.priority.title ?? "Priority"} · Dispatch`);
  if (read.state === "loading") return <RecordSkeleton label="Loading the priority" />;
  if (read.state === "error")
    return (
      <Frame label="Priority">
        <PageFailure fault={read} noun="the priority" one />
      </Frame>
    );
  if (items === undefined || item === undefined)
    return (
      <Frame label="Priority">
        <EmptyState description="No priority of that id is written." title="No such priority" />
      </Frame>
    );
  return <PriorityShown item={item} items={items} />;
}

/**
 * The priority `item` once the read holds it: its title and owner, its description and the work
 * advancing it, beside its history. It settles the priority's refused writes with the reader
 * (`usePriorityWrites`), since it draws the fields they are offered beside; going, it hands them
 * back to the shell's line.
 */
function PriorityShown({
  item,
  items,
}: {
  item: PriorityItem;
  items: readonly PriorityItem[];
}): ReactNode {
  const {
    description,
    description_tree: descriptionTree,
    description_tree_exact: descriptionTreeExact,
    id,
    title,
  } = item.priority;
  const [open, setOpen] = useState(true);
  // Where the owner's notice of the reader's kept texts stands: on a line under the owner.
  const [ownerNoticeAt, setOwnerNoticeAt] = useState<HTMLElement | null>(null);
  const shown = useMemo(() => [id], [id]);
  const { canWrite, describe, keep, kept, keptMadeOn, patch, rename } = usePriorityWrites(shown);
  const keptDescription = kept(id, "description", description);
  // Every owner the priorities name, which the owner's field offers.
  const owners = useMemo(
    () => [...new Set(items.map(ownerOf))].sort((a, b) => a.localeCompare(b)),
    [items]
  );
  // Each priority's title by its id, which the work table's Advances column names.
  const titles = useMemo(
    () => new Map(items.map((one) => [one.priority.id, one.priority.title])),
    [items]
  );
  return (
    <Frame label={title}>
      <ScrollBody className="py-6">
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className={cn(textBoxClass, "flex-1")}>
            <div className="flex flex-col gap-2" data-testid="priority-header">
              {canWrite ? (
                // A writer's title is upstream's field, drawn as the page's heading; the repaint
                // sets it in a record title's type.
                <div data-slot="priority-title">
                  <InPlaceField
                    closed="heading"
                    kept={kept(id, "title", title)}
                    keptMadeOn={(text) => keptMadeOn(id, "title", text)}
                    label="Title"
                    maxLength={ISSUE_TITLE_MAX}
                    onKeptChange={(texts) => keep(id, "title", texts)}
                    onSave={(next, from, on) =>
                      rename(id, next, from, on, textWriteLabel("title", title, next))
                    }
                    required
                    value={title}
                  />
                </div>
              ) : (
                <RecordTitle>{title}</RecordTitle>
              )}
              {canWrite ? (
                <div className="flex flex-wrap items-center gap-2">
                  <InPlaceField
                    closed="chip"
                    label="Owner"
                    noticeAt={ownerNoticeAt}
                    onSave={(next) =>
                      patch.mutate({
                        id,
                        input: { owner: next },
                        label: `Owner of the priority “${title}”`,
                      })
                    }
                    options={owners}
                    placeholder="Who holds it"
                    value={item.priority.owner}
                  />
                </div>
              ) : (
                <PropertiesPanel stacked>
                  <Property label="Owner">{ownerOf(item)}</Property>
                </PropertiesPanel>
              )}
              {/* The owner's notice, on a line of its own; empty, it takes no room. */}
              <div className="empty:hidden" ref={setOwnerNoticeAt} />
            </div>
            <section aria-label="Description" className="flex flex-col gap-2">
              <div>
                <Button
                  aria-expanded={open}
                  aria-label={open ? "Description" : "Description, closed"}
                  className="group/fold"
                  onClick={() => setOpen((was) => !was)}
                  size="sm"
                  variant="ghost"
                >
                  <FoldMark />
                  Description
                </Button>
              </div>
              {/* A reader who may not write reads it in the read view. A writer's editor is drawn
                  while closed too where it keeps the reader's text beside it, so the notice of a
                  refused write stays on the page; it is in the read view's type. */}
              {!canWrite ? (
                open ? (
                  <ReadDescription
                    description={description}
                    exact={descriptionTreeExact}
                    tree={descriptionTree}
                  />
                ) : null
              ) : open || keptDescription.length > 0 ? (
                <ReadingEditorProvider>
                  <PriorityDescription
                    boxed={false}
                    canWrite={canWrite}
                    description={description}
                    descriptionTree={descriptionTree}
                    descriptionTreeExact={descriptionTreeExact}
                    kept={keptDescription}
                    keptMadeOn={(text) => keptMadeOn(id, "description", text)}
                    label="Description"
                    onKeptChange={(texts) => keep(id, "description", texts)}
                    onSave={(next, from, on) =>
                      describe(id, next, from, on, textWriteLabel("description", title, next))
                    }
                  />
                </ReadingEditorProvider>
              ) : null}
            </section>
            <section aria-label="Work advancing this priority" className="flex flex-col gap-2">
              <OpenInProjects id={id} title={title} />
              <IssuesTable
                layout={WORK_LAYOUT}
                listing={{ advances: id }}
                priorityTitles={titles}
                stateKey={WORK_PREFIX}
              />
            </section>
          </div>
          <PriorityMargin id={id} />
        </div>
      </ScrollBody>
    </Frame>
  );
}

/** The description as a reader who may not write reads it: the server's reading of it
 *  (`description_tree`) in the read view, with upstream's line where the server's parser does not
 *  take it whole (`exact`), or upstream's words where none is written. */
function ReadDescription({
  description,
  exact,
  tree,
}: {
  description: string;
  exact: PriorityItem["priority"]["description_tree_exact"];
  tree: PriorityItem["priority"]["description_tree"];
}): ReactNode {
  if (description.trim() === "")
    return (
      <Text render={<p />} tone="muted">
        {NONE_WRITTEN}
      </Text>
    );
  return (
    <>
      <Markdown markdown={description} size="reading" tree={tree} />
      {tree !== undefined && exact === false ? (
        <Text render={<p />} tone="muted">
          {NOT_MARKDOWN}
        </Text>
      ) : null}
    </>
  );
}

/** One link for each project with open work under the priority, A to Z: that project's table
 *  narrowed to these issues, its chip naming the priority (`selectIssues`). */
function OpenInProjects({ id, title }: { id: string; title: string }): ReactNode {
  const work = usePriorityWork(id);
  if (work.state !== "ready" || work.data.size === 0) return null;
  return (
    <Text className="flex flex-wrap gap-x-3" render={<p />} tone="muted">
      {[...work.data.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([project, keys]) => {
          const picked = selectIssues(new URLSearchParams(), keys, title);
          return (
            <PageLink
              className="text-foreground underline-offset-4 hover:underline"
              key={project}
              page={routes.project.issues}
              params={{ key: project }}
              search={{
                only: picked.get("only") ?? "",
                onlyLabel: picked.get("onlyLabel") ?? "",
                nofilter: picked.get("nofilter") ?? "",
              }}
            >
              Open in {project}
            </PageLink>
          );
        })}
    </Text>
  );
}
