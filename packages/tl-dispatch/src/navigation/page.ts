import {
  liveViewSessionOf,
  parseIssuePath,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
} from "@/upstream/routes";

import type { PageAddress, PageRoute } from "./page-route";
import { inboxAddress } from "./routes";

/** Upstream's rules for the frame an address gets: a page upstream draws takes them. */
export function upstreamLayout({ pathname, search }: PageAddress) {
  const inbox = routeIsInbox(pathname);
  return {
    fillsViewport: routeFillsViewport(pathname) ? true : inbox && ("reading-pane" as const),
    margin: routeHasMargin(pathname, search),
    outlineFrame: parseIssuePath(pathname, search) !== undefined,
    issue: parseIssuePath(pathname)?.key,
    project: routeProjectOf(pathname),
    inbox,
    liveView: liveViewSessionOf(pathname),
  };
}

/** The frame of every rebuilt page (FR4): it meets the panel's edges and pads itself, and it fills
 *  the viewport, so each of its columns scrolls on its own under the header. */
export function flushLayout(address: PageAddress) {
  return { ...upstreamLayout(address), flush: true, fillsViewport: true };
}

/** The frame of a rebuilt list page: while its code loads, skeleton rows show under the header
 *  (ES4). */
export function listLayout(address: PageAddress) {
  return { ...flushLayout(address), skeleton: "list" as const };
}

/** The frame of a rebuilt list whose rows sit under group headers (Agents, a project's issues):
 *  its skeleton starts with the band its first group's header draws, so the rows do not move. */
export function groupedListLayout(address: PageAddress) {
  return { ...flushLayout(address), skeleton: "grouped-list" as const };
}

/** The frame of a rebuilt list of two-line rows (Answered by you). */
export function twoLineListLayout(address: PageAddress) {
  return { ...flushLayout(address), skeleton: "two-line-list" as const };
}

/** The Inbox's frame: two-line rows, under group headers unless the address groups by none. */
export function inboxLayout(address: PageAddress) {
  const grouped = inboxAddress(address.search).group !== "none";
  return {
    ...flushLayout(address),
    skeleton: grouped ? ("grouped-two-line-list" as const) : ("two-line-list" as const),
  };
}

/** The frame of a rebuilt record page (IV4), the one layout a record's route takes: while its code
 *  loads, the record's frame with a still breadcrumb and title, as `RecordSkeleton` draws it when
 *  the record reads, with the panel's column or the outline's width beside the title (`side`), so
 *  nothing moves (ES4). An address `upstream` names (the document's editor) takes upstream's
 *  frame instead. */
export function recordLayout({
  side,
  upstream,
}: {
  /** What stands beside the text: the properties panel, or the outline. */
  side?: "panel" | "outline";
  upstream?: (address: PageAddress) => boolean;
} = {}) {
  const skeleton = side === undefined ? ("record" as const) : (`record-${side}` as const);
  return (address: PageAddress) =>
    upstream?.(address) === true ? upstreamLayout(address) : { ...flushLayout(address), skeleton };
}

/** The frame of a rebuilt dashboard (Delivery, Pipeline): while its code loads, its cards'
 *  outlines show under the header (ES4). */
export function dashboardLayout(address: PageAddress) {
  return { ...flushLayout(address), skeleton: "dashboard" as const };
}

/**
 * One page of the app: its routes, which app's code draws it, and the upstream view files it maps.
 * `Layout` is the app's frame options, which navigation carries and reads none of.
 */
export interface Page<Layout = unknown> {
  id: string;
  server: "upstream" | "fork";
  /** Named, so a link names the route it opens and is typed from its path. */
  routes: Readonly<Record<string, PageRoute<string, string, Layout>>>;
  /** Files or globs under upstream's `web/src`; a page this app serves names files. */
  views: readonly string[];
}
