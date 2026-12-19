import { type ReactNode, type RefObject, useRef } from "react";
import { PageFallback } from "@/loading/page-skeleton";
import { useAddress } from "@/navigation/hooks";
import { useInboxFillsWindow } from "@/parts/split-view";
import { useFlag } from "@/stores/flags";
import type { MarginDrawer } from "@/upstream/shell";
import {
  MD_VIEWPORT_QUERY,
  COMPACT_VIEWPORT_QUERY as UNDER_1280_QUERY,
  useInboxFillsViewport,
  useKeyboardFit,
  useMediaQuery,
} from "@/upstream/shell";
import { IssueFrameFallback, IssuePageFallback } from "./page-fallbacks";
import { useCurrentRoute } from "./page-layout";
import { useDetailsDrawer } from "./use-details-drawer";
import { pageIdentityOf, useFocusMainOnPageChange } from "./use-focus-main";
import { type ShellPreferences, useShellPreferences } from "./use-shell-preferences";

export interface ShellLayout {
  pathname: string;
  preferences: ShellPreferences;
  compact: boolean;
  marginBeside: boolean;
  newIssuePage: boolean;
  issueFrame: boolean;
  pageFallback: () => ReactNode;
  inDrawer: boolean;
  fillsViewport: boolean;
  flush: boolean;
  hasMargin: boolean;
  onInbox: boolean;
  project: string | undefined;
  liveView: string | undefined;
  detailsDrawer: MarginDrawer | undefined;
  mainRef: RefObject<HTMLElement | null>;
}

/**
 * On a page that is no issue's, a skeleton with no issue tabs: upstream shows an issue page's tabs
 * on every page that is not the frame.
 */
export function pageFallbackOf(issueFrame: boolean, issue: string | undefined): () => ReactNode {
  if (issueFrame) return IssueFrameFallback;
  return issue === undefined ? PageFallback : IssuePageFallback;
}

export function useShellLayout(): ShellLayout {
  const { pathname } = useAddress();
  const { route, newIssuePage } = useCurrentRoute();
  const layout = route?.layout ?? {};
  const preferences = useShellPreferences();
  const issueFrame = newIssuePage && layout.outlineFrame === true;
  const compact = !useMediaQuery(MD_VIEWPORT_QUERY);
  const marginBeside = !useMediaQuery(UNDER_1280_QUERY);
  const upstreamInboxFills = useInboxFillsViewport();
  const newInboxFills = useInboxFillsWindow();
  const newInbox = useFlag("new-inbox");
  const detailsDrawer = useDetailsDrawer(issueFrame, layout.issue);
  const fillsViewport =
    layout.fillsViewport === true ||
    (layout.fillsViewport === "reading-pane" && (newInbox ? newInboxFills : upstreamInboxFills));
  const mainRef = useRef<HTMLElement | null>(null);
  useKeyboardFit(mainRef, fillsViewport);
  useFocusMainOnPageChange(mainRef, pageIdentityOf(layout, pathname));
  return {
    pathname,
    preferences,
    compact,
    marginBeside,
    newIssuePage,
    issueFrame,
    pageFallback: pageFallbackOf(issueFrame, layout.issue),
    inDrawer: compact || issueFrame,
    fillsViewport,
    flush: layout.flush === true,
    hasMargin: layout.margin === true,
    onInbox: layout.inbox === true,
    project: layout.project,
    liveView: layout.liveView,
    detailsDrawer,
    mainRef,
  };
}
