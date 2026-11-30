import type { InboxListAddress } from "@/data/inbox/list";
import {
  AGENT_ARTIFACT_PATH,
  AGENT_LIVE_PATH,
  ANSWERS_PATH,
  PERSON_PATH,
  parseInboxSearch,
} from "@/upstream/routes";

import { routePath } from "./page-route";

export type { RoutePath } from "./page-route";

/**
 * The Inbox's address as the new Inbox reads it: upstream's reading, except that no `?group=` is
 * the "Needs you" grouping and `?group=priority` is upstream's Priority bands (INB-16, INB-55).
 */
export function inboxAddress(search: string): InboxListAddress {
  const { group, ...route } = parseInboxSearch(search);
  const named = new URLSearchParams(search).get("group");
  return { ...route, group: named === "priority" ? "priority" : (group ?? "needs-you") };
}

/**
 * The addresses of each page, by its id and the name of the route. A link names one, so the shell
 * and a feature link to a page without an import of its route file, which puts each on its route.
 */
export const routes = {
  inbox: {
    // The key the old Replies address sets; the Inbox reads its other keys itself.
    home: routePath({ path: "/", search: ["type"] }),
    answers: routePath({ path: ANSWERS_PATH }),
    replies: routePath({ path: "/replies" }),
    // An old address upstream keeps: it draws the Inbox, which reads nothing from it.
    credentials: routePath({ path: "/credentials/*" }),
  },
  agents: {
    // `item` names the agent the peek shows; `group`, `machine` and `role` narrow the list to
    // those values, by commas, and `q` to the agents its words find.
    list: routePath({ path: "/agents", search: ["item", "group", "machine", "role", "q"] }),
    // `item` names the broadcast the peek shows.
    broadcasts: routePath({ path: "/agents/broadcasts", search: ["item"] }),
    broadcast: routePath({ path: "/agents/broadcasts/:id" }),
    live: routePath({ path: AGENT_LIVE_PATH }),
    artifact: routePath({ path: AGENT_ARTIFACT_PATH }),
  },
  machines: {
    // `item` names the machine the peek shows.
    list: routePath({ path: "/machines", search: ["item"] }),
    // `window` names the tmux window drawn: `<socket>:<server pid>:<window id>`.
    machine: routePath({ path: "/machines/:machine", search: ["window"] }),
  },
  issue: {
    issue: routePath({ path: "/issues/:key/*" }),
  },
  priorities: {
    // `item` names the priority the peek shows.
    list: routePath({ path: "/priorities", search: ["item"] }),
    priority: routePath({ path: "/priorities/:id" }),
  },
  project: {
    // The Issues tab's filters and table keep their own keys, which the bare path carries over.
    overview: routePath({ path: "/projects/:key" }),
    architecture: routePath({ path: "/projects/:key/architecture" }),
    // `only`, `onlyLabel` and `nofilter` narrow the table to named issues, as a priority's
    // "Open in" link asks (upstream's `selectIssues`).
    issues: routePath({ path: "/projects/:key/issues", search: ["only", "onlyLabel", "nofilter"] }),
    documents: routePath({ path: "/projects/:key/documents" }),
  },
  document: {
    // `mode=edit` opens the live editor; a comment or an earlier version opens it too.
    document: routePath({
      path: "/projects/:key/documents/:slug",
      search: ["mode", "comment", "version"],
    }),
  },
  people: {
    person: routePath({ path: PERSON_PATH }),
  },
  settings: {
    settings: routePath({ path: "/settings" }),
  },
  delivery: {
    delivery: routePath({
      path: "/delivery",
      search: [
        "window",
        "from",
        "to",
        "q",
        "repo",
        "parentAgent",
        "session",
        "issue",
        "priority",
        "component",
        "author",
        "rework",
        "deployed",
        "mode",
        "colorBy",
        "lanes",
        "agents",
      ],
    }),
    pipeline: routePath({ path: "/pipeline", search: ["at"] }),
  },
  "machine-login": {
    machine: routePath({ path: "/credentials/machine" }),
  },
  "not-found": {
    any: routePath({ path: "/*" }),
  },
} as const;
