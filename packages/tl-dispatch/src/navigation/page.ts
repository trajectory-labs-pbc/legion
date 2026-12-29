import {
  liveViewSessionOf,
  parseIssuePath,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
  unknownToShell,
} from "@/upstream/routes";

import type { PageAddress, PageRoute } from "./page-route";

export function upstreamLayout({ pathname, search }: PageAddress) {
  const inbox = routeIsInbox(pathname);
  return {
    fillsViewport: routeFillsViewport(pathname) ? true : inbox && ("reading-pane" as const),
    margin: routeHasMargin(pathname, search),
    outlineFrame: parseIssuePath(pathname, search) !== undefined,
    issue: parseIssuePath(pathname)?.key,
    project: routeProjectOf(pathname),
    newIssuePageOnly: unknownToShell(pathname),
    inbox,
    liveView: liveViewSessionOf(pathname),
  };
}

export interface Page<Layout = unknown> {
  id: string;
  server: "upstream" | "fork";
  routes: Readonly<Record<string, PageRoute<string, string, Layout>>>;
  /** Files or globs under upstream's `web/src`; a page this app serves names files. */
  views: readonly string[];
}
