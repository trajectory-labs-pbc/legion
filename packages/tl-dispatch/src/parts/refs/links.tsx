import type { ComponentProps, ReactNode } from "react";

import { PageLink } from "@/navigation/page-link";
import { pageHref } from "@/navigation/page-route";
import { safeExternalHref } from "@/navigation/references";
import { routes } from "@/navigation/routes";

/** What a record link passes on to its anchor: a list row's content, a class, a handler. */
type AnchorProps = Omit<ComponentProps<"a">, "href"> & { replace?: boolean };

/**
 * The one place a link to a record's page is written: an issue, an ask, an agent's live view, a
 * project, a priority, a document and a person. A list row takes one as its `render`; a ref of
 * this part draws one around its content. The design rules refuse a `PageLink` to these routes
 * anywhere else.
 */
export function IssueLink({ issueKey, ...props }: AnchorProps & { issueKey: string }): ReactNode {
  return <PageLink {...props} page={routes.issue.issue} params={{ key: issueKey }} />;
}

export function AskLink({
  issueKey,
  askId,
  ...props
}: AnchorProps & { issueKey: string; askId: string }): ReactNode {
  return (
    <PageLink
      {...props}
      page={routes.issue.issue}
      params={{ key: issueKey, "*": `asks/${askId}` }}
    />
  );
}

export function AgentLink({ sessionId, ...props }: AnchorProps & { sessionId: string }): ReactNode {
  return <PageLink {...props} page={routes.agents.live} params={{ sessionId }} />;
}

export function ProjectLink({ project, ...props }: AnchorProps & { project: string }): ReactNode {
  return <PageLink {...props} page={routes.project.overview} params={{ key: project }} />;
}

export function PriorityLink({ id, ...props }: AnchorProps & { id: string }): ReactNode {
  return <PageLink {...props} page={routes.priorities.priority} params={{ id }} />;
}

export function DocumentLink({
  project,
  slug,
  ...props
}: AnchorProps & { project: string; slug: string }): ReactNode {
  return <PageLink {...props} page={routes.document.document} params={{ key: project, slug }} />;
}

export function PersonLink({ login, ...props }: AnchorProps & { login: string }): ReactNode {
  return <PageLink {...props} page={routes.people.person} params={{ login }} />;
}

export function MachineLink({ host, ...props }: AnchorProps & { host: string }): ReactNode {
  return <PageLink {...props} page={routes.machines.machine} params={{ machine: host }} />;
}

export function BroadcastLink({ id, ...props }: AnchorProps & { id: string }): ReactNode {
  return <PageLink {...props} page={routes.agents.broadcast} params={{ id }} />;
}

/** A pull request's page outside Dispatch, in a new tab. An address that is not http or https
 *  opens nothing, so it draws a span. */
export function PullRequestLink({
  url,
  ...props
}: Omit<ComponentProps<"a">, "href"> & { url: string }): ReactNode {
  const href = safeExternalHref(url);
  if (href === null) return <span {...props} />;
  return <a {...props} href={href} rel="noreferrer" target="_blank" />;
}

/** Each record page's address, for a copied link. */
export const recordHref = {
  issue: (issueKey: string) => pageHref(routes.issue.issue, { key: issueKey }),
  agent: (sessionId: string) => pageHref(routes.agents.live, { sessionId }),
  project: (project: string) => pageHref(routes.project.overview, { key: project }),
  priority: (id: string) => pageHref(routes.priorities.priority, { id }),
  document: (project: string, slug: string) =>
    pageHref(routes.document.document, { key: project, slug }),
};
