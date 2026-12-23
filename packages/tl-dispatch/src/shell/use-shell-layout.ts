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
import { IssueFrameFallback, IssuePageFallback, OwnIssueFallback } from "./page-fallbacks";
import { useCurrentRoute } from "./page-layout";
import { useDetailsDrawer } from "./use-details-drawer";
import { pageIdentityOf, useFocusMainOnPageChange } from "./use-focus-main";
import { type ShellPreferences, useShellPreferences } from "./use-shell-preferences";

/** The frame the current page gets on this viewport, with the reader's choices. */
export interface ShellLayout {
  pathname: string;
  preferences: ShellPreferences;
  /** Below 768 px: a top bar, the navigation in a drawer, and no room for the issue frame's rail. */
  compact: boolean;
  /** 1280 px and wider: the margin is a column beside main, as upstream draws it. */
  marginBeside: boolean;
  /** The reader draws the new (outline) issue page, by their choice or the address's. */
  newIssuePage: boolean;
  /** The outline issue page frames itself. */
  issueFrame: boolean;
  /** The fork's own issue page, which draws the margin in its panel (the "New issue page" flag). */
  ownIssuePage: boolean;
  /** What main shows while the page's code loads. */
  pageFallback: () => ReactNode;
  /** The navigation is a drawer, not a sidebar. */
  inDrawer: boolean;
  fillsViewport: boolean;
  flush: boolean;
  hasMargin: boolean;
  onInbox: boolean;
  project: string | undefined;
  liveView: string | undefined;
  /** The issue frame's Details drawer. */
  detailsDrawer: MarginDrawer | undefined;
  mainRef: RefObject<HTMLElement | null>;
}

/**
 * What main shows while a page's code loads: the issue frame's outline, an issue page's tabs, or,
 * on any other page, a skeleton with no issue tabs. Upstream shows an issue page's tabs on every
 * page that is not the frame.
 */
export function pageFallbackOf(issueFrame: boolean, issue: string | undefined): () => ReactNode {
  if (issueFrame) return IssueFrameFallback;
  return issue === undefined ? PageFallback : IssuePageFallback;
}

/**
 * The current page's layout on this viewport. It also fits main to the on-screen keyboard and
 * moves focus to main when another page opens.
 */
export function useShellLayout(): ShellLayout {
  const { pathname } = useAddress();
  const { route, newIssuePage } = useCurrentRoute();
  const layout = route?.layout ?? {};
  const preferences = useShellPreferences();
  const ownIssuePage = useFlag("new-issue-page") && layout.issue !== undefined;
  const issueFrame = !ownIssuePage && newIssuePage && layout.outlineFrame === true;
  const compact = !useMediaQuery(MD_VIEWPORT_QUERY);
  const marginBeside = !useMediaQuery(UNDER_1280_QUERY);
  // Upstream's Inbox also fills it below the reading pane's width while the reader has a row open.
  const upstreamInboxFills = useInboxFillsViewport();
  const newInboxFills = useInboxFillsWindow();
  const newInbox = useFlag("new-inbox");
  const detailsDrawer = useDetailsDrawer(issueFrame || ownIssuePage, layout.issue);
  const fillsViewport =
    ownIssuePage ||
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
    newIssuePage: newIssuePage && !ownIssuePage,
    issueFrame,
    ownIssuePage,
    pageFallback: ownIssuePage ? OwnIssueFallback : pageFallbackOf(issueFrame, layout.issue),
    inDrawer: compact || issueFrame,
    fillsViewport,
    flush: ownIssuePage || layout.flush === true,
    hasMargin: !ownIssuePage && layout.margin === true,
    onInbox: layout.inbox === true,
    project: layout.project,
    liveView: layout.liveView,
    detailsDrawer,
    mainRef,
  };
}
