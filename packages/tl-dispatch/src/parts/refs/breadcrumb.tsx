import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@legion/ui/components/breadcrumb";
import { useRecordTitleOut } from "@legion/ui/lib/record-frame";
import { Fragment, type ReactElement, type ReactNode } from "react";

import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { DocumentLink, ProjectLink } from "./links";

/** One step of the way back: its words, and the link it opens, if it is not the page itself. */
interface Crumb {
  key: string;
  label: ReactNode;
  link?: ReactElement;
}

/** A record page's way back (IV4): each step a link, ending at the record's list. While the title
 *  shows, the record's name is no step: the title shows it once, in the text box. Once the title
 *  has left the scroller, `name` is the last step, with no link, as Linear does. A page with no
 *  title in its body names the record `always`. */
function RecordBreadcrumb({
  trail,
  name,
  always = false,
}: {
  trail: readonly Crumb[];
  name?: ReactNode;
  always?: boolean;
}): ReactNode {
  const titleOut = useRecordTitleOut();
  const named = (always || titleOut) && name !== undefined;
  const steps = named ? [...trail, { key: "record", label: name }] : trail;
  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap">
        {steps.map((crumb, index) => (
          <Fragment key={crumb.key}>
            {index === 0 ? null : <BreadcrumbSeparator />}
            <BreadcrumbItem className="min-w-0">
              {crumb.link === undefined ? (
                <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink className="truncate" render={crumb.link}>
                  {crumb.label}
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

/** A chat's way back (LV-1): "Agents", then the agent, always, since a chat has no title in its
 *  body; its running state leads the name and its connection follows it. */
export function AgentBreadcrumb({
  name,
  state,
  presence,
}: {
  name?: string;
  /** Whether the agent runs, before its name. */
  state?: ReactNode;
  /** The view's connection to the session, after its name. */
  presence?: ReactNode;
}): ReactNode {
  return (
    <RecordBreadcrumb
      always
      name={
        name === undefined ? undefined : (
          <span className="flex min-w-0 items-center gap-1.5">
            {state}
            <span className="truncate">{name}</span>
            {presence}
          </span>
        )
      }
      trail={[{ key: "list", label: "Agents", link: <PageLink page={routes.agents.list} /> }]}
    />
  );
}

/** "Priorities", the priority's way back, then its `name` once its title is out of view. */
export function PriorityBreadcrumb({ name }: { name?: string }): ReactNode {
  return (
    <RecordBreadcrumb
      name={name}
      trail={[
        { key: "list", label: "Priorities", link: <PageLink page={routes.priorities.list} /> },
      ]}
    />
  );
}

/**
 * "Project › Documents", a document's way back, then its `name` once its title is out of view.
 * Over the editor, which is a page of the document, the trail goes on to the document, a link
 * back to its read view, then "Editing".
 */
export function DocumentBreadcrumb({
  project,
  slug,
  name,
  editing = false,
}: {
  project: string;
  slug: string;
  /** The document's name; none until it loads. */
  name?: string;
  editing?: boolean;
}): ReactNode {
  return (
    <RecordBreadcrumb
      name={editing ? undefined : name}
      trail={[
        { key: "project", label: project, link: <ProjectLink project={project} /> },
        {
          key: "documents",
          label: "Documents",
          link: <PageLink page={routes.project.documents} params={{ key: project }} />,
        },
        ...(editing
          ? [
              {
                key: "document",
                label: name ?? slug,
                link: <DocumentLink project={project} slug={slug} />,
              },
              { key: "editing", label: "Editing" },
            ]
          : []),
      ]}
    />
  );
}
