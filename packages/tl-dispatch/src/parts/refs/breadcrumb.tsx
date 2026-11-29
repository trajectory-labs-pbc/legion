import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@legion/ui/components/breadcrumb";
import { useRecordTitleOut } from "@legion/ui/lib/record-frame";
import { ChevronLeftIcon } from "lucide-react";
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
 *  title in its body names the record `always`. With `backOnPhone`, a phone's bar draws the way
 *  back as a chevron, still named by its words, and no separators, so the name has the room. With
 *  `nearestOnPhone`, a phone's bar keeps the steps from the nearest link on, so a long trail is
 *  not cut beside the bar's buttons. */
function RecordBreadcrumb({
  trail,
  name,
  always = false,
  backOnPhone = false,
  nearestOnPhone = false,
}: {
  trail: readonly Crumb[];
  name?: ReactNode;
  always?: boolean;
  backOnPhone?: boolean;
  nearestOnPhone?: boolean;
}): ReactNode {
  const titleOut = useRecordTitleOut();
  const named = (always || titleOut) && name !== undefined;
  const steps = named ? [...trail, { key: "record", label: name }] : trail;
  const links = steps.flatMap((crumb, index) => (crumb.link === undefined ? [] : [index]));
  const nearest = nearestOnPhone ? (links.at(-1) ?? 0) : 0;
  return (
    <Breadcrumb>
      <BreadcrumbList className="flex-nowrap">
        {steps.map((crumb, index) => (
          <Fragment key={crumb.key}>
            {index === 0 ? null : (
              <BreadcrumbSeparator
                className={backOnPhone || index <= nearest ? "max-md:hidden" : undefined}
              />
            )}
            <BreadcrumbItem className={index < nearest ? "min-w-0 max-md:hidden" : "min-w-0"}>
              {crumb.link === undefined ? (
                <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink className="truncate" render={crumb.link}>
                  {backOnPhone ? (
                    <>
                      <ChevronLeftIcon aria-hidden className="size-4 md:hidden" />
                      <span className="max-md:sr-only">{crumb.label}</span>
                    </>
                  ) : (
                    crumb.label
                  )}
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
      backOnPhone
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

/** "Machines", a machine's way back, then its `name` once its title is out of view. */
/** "Settings", the way back from a page of its own under Settings, then the page's `name`, its h1,
 *  in the bar: the page has no title in its body. */
export function SettingsBreadcrumb({ name }: { name: string }): ReactNode {
  return (
    <RecordBreadcrumb
      always
      backOnPhone
      name={<h1 className="truncate">{name}</h1>}
      trail={[
        { key: "settings", label: "Settings", link: <PageLink page={routes.settings.settings} /> },
      ]}
    />
  );
}

/** "Agents › Broadcasts", a broadcast's way back, then its `name` once its title is out of view. */
export function BroadcastBreadcrumb({ name }: { name?: string }): ReactNode {
  return (
    <RecordBreadcrumb
      name={name}
      trail={[
        { key: "agents", label: "Agents", link: <PageLink page={routes.agents.list} /> },
        { key: "list", label: "Broadcasts", link: <PageLink page={routes.agents.broadcasts} /> },
      ]}
    />
  );
}

export function MachineBreadcrumb({ name }: { name?: string }): ReactNode {
  return (
    <RecordBreadcrumb
      name={name}
      trail={[{ key: "list", label: "Machines", link: <PageLink page={routes.machines.list} /> }]}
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
      nearestOnPhone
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
