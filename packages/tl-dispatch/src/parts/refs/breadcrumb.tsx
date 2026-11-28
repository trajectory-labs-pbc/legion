import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@legion/ui/components/breadcrumb";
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

/** A record page's way back (IV4): each step a link, ending at the record's list. The record's own
 *  name is never a step: the title shows it once, in the text box. */
function RecordBreadcrumb({ trail }: { trail: readonly Crumb[] }): ReactNode {
  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap">
        {trail.map((crumb, index) => (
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

/** "Agents", the conversation's way back. */
export function AgentBreadcrumb(): ReactNode {
  return (
    <RecordBreadcrumb
      trail={[{ key: "list", label: "Agents", link: <PageLink page={routes.agents.list} /> }]}
    />
  );
}

/** "Priorities", the priority's way back. */
export function PriorityBreadcrumb(): ReactNode {
  return (
    <RecordBreadcrumb
      trail={[
        { key: "list", label: "Priorities", link: <PageLink page={routes.priorities.list} /> },
      ]}
    />
  );
}

/**
 * "Project › Documents", a document's way back. Over the editor, which is a page of the document,
 * the trail goes on to the document, a link back to its read view, then "Editing".
 */
export function DocumentBreadcrumb({
  project,
  slug,
  name,
  editing = false,
}: {
  project: string;
  slug: string;
  /** The document's name for the editor's trail; none until it loads. */
  name?: string;
  editing?: boolean;
}): ReactNode {
  return (
    <RecordBreadcrumb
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
