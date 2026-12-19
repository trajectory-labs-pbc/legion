import type { InboxListAddress } from "@/data/inbox/list";
import {
  AGENT_ARTIFACT_PATH,
  AGENT_LIVE_PATH,
  AGENT_WORKSPACE_PATH,
  ANSWERS_PATH,
  buildInboxPath,
  PERSON_PATH,
  parseInboxSearch,
} from "@/upstream/routes";

import { routePath } from "./page-route";

export type { RoutePath } from "./page-route";

/**
 * The Inbox's address as the new Inbox reads it: upstream's reading, except that no `?group=` is
 * the "Needs you" grouping and `?group=priority` is upstream's Priority bands (R3).
 */
export function inboxAddress(search: string): InboxListAddress {
  const { group, ...route } = parseInboxSearch(search);
  const named = new URLSearchParams(search).get("group");
  return { ...route, group: named === "priority" ? "priority" : (group ?? "needs-you") };
}

/**
 * The Inbox's address that `inboxAddress` reads back as `address`. Upstream leaves out
 * `?group=priority`, its own default, so it is put back: here no `?group=` is "Needs you".
 */
export function inboxHref(address: InboxListAddress): string {
  const { group, ...route } = address;
  const path = buildInboxPath({ ...route, group: group === "needs-you" ? undefined : group });
  if (group !== "priority") return path;
  return `${path}${path === "/" ? "?" : "&"}group=priority`;
}

/**
 * The addresses of each page, by its id and the name of the route. A link names one, so the shell
 * and a feature link to a page without an import of its route file, which puts each on its route.
 */
export const routes = {
  inbox: {
    // The keys the old Replies and Answers addresses set; the Inbox reads its other keys itself.
    home: routePath({ path: "/", search: ["type", "show"] }),
    answers: routePath({ path: ANSWERS_PATH }),
    replies: routePath({ path: "/replies" }),
    // An old address upstream keeps: it draws the Inbox, which reads nothing from it.
    credentials: routePath({ path: "/credentials/*" }),
  },
  // The edits this browser keeps and cannot send, under the Inbox.
  "unsent-edits": {
    list: routePath({ path: "/unsent-edits" }),
    document: routePath({ path: "/unsent-edits/:artifactId" }),
  },
  agents: {
    list: routePath({ path: "/agents" }),
    broadcasts: routePath({ path: "/agents/broadcasts" }),
    broadcast: routePath({ path: "/agents/broadcasts/:id" }),
    live: routePath({ path: AGENT_LIVE_PATH }),
    workspace: routePath({ path: AGENT_WORKSPACE_PATH }),
    artifact: routePath({ path: AGENT_ARTIFACT_PATH }),
  },
  machines: {
    list: routePath({ path: "/machines" }),
    machine: routePath({ path: "/machines/:machine" }),
  },
  issue: {
    issue: routePath({ path: "/issues/:key/*" }),
  },
  priorities: {
    list: routePath({ path: "/priorities" }),
    priority: routePath({ path: "/priorities/:id" }),
  },
  project: {
    overview: routePath({ path: "/projects/:key" }),
    architecture: routePath({ path: "/projects/:key/architecture" }),
    issues: routePath({ path: "/projects/:key/issues" }),
    documents: routePath({ path: "/projects/:key/documents" }),
  },
  document: {
    document: routePath({ path: "/projects/:key/documents/:slug" }),
  },
  people: {
    person: routePath({ path: PERSON_PATH }),
  },
  settings: {
    settings: routePath({ path: "/settings" }),
  },
  delivery: {
    delivery: routePath({ path: "/delivery" }),
    pipeline: routePath({ path: "/pipeline" }),
  },
  "machine-login": {
    machine: routePath({ path: "/credentials/machine" }),
  },
  "not-found": {
    any: routePath({ path: "/*" }),
  },
} as const;
