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

/** A record page's way back to its list (IV10): each step a link, the last the page itself. */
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

/** "Agents › name", the conversation's way back. */
export function AgentBreadcrumb({ name }: { name: string }): ReactNode {
  return (
    <RecordBreadcrumb
      trail={[
        { key: "list", label: "Agents", link: <PageLink page={routes.agents.list} /> },
        { key: "agent", label: name },
      ]}
    />
  );
}

/** "Priorities › #N", the priority's way back. */
export function PriorityBreadcrumb({ place }: { place?: number }): ReactNode {
  return (
    <RecordBreadcrumb
      trail={[
        { key: "list", label: "Priorities", link: <PageLink page={routes.priorities.list} /> },
        ...(place === undefined
          ? []
          : [{ key: "priority", label: <span className="tabular-nums">#{place}</span> }]),
      ]}
    />
  );
}

/**
 * "Project › Documents › name", a document's way back. While the editor is open, the name links
 * back to the read view.
 */
export function DocumentBreadcrumb({
  project,
  slug,
  name,
  editing = false,
}: {
  project: string;
  slug: string;
  /** None until the document loads. */
  name?: string;
  editing?: boolean;
}): ReactNode {
  const documentName = name ?? slug;
  return (
    <RecordBreadcrumb
      trail={[
        { key: "project", label: project, link: <ProjectLink project={project} /> },
        {
          key: "documents",
          label: "Documents",
          link: <PageLink page={routes.project.documents} params={{ key: project }} />,
        },
        editing
          ? {
              key: "document",
              label: documentName,
              link: <DocumentLink project={project} slug={slug} />,
            }
          : { key: "document", label: documentName },
        ...(editing ? [{ key: "editing", label: "Editing" }] : []),
      ]}
    />
  );
}
