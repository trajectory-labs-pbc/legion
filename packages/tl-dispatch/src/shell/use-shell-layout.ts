import { type ReactNode, type RefObject, useRef, useState } from "react";
import { PageFallback } from "@/loading/page-skeleton";
import { useAddress, useDoneShown, usePageEntry } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { useInboxFillsWindow } from "@/parts/split-view";
import { useFlag } from "@/stores/flags";
import type { AgentWorkspace, MarginDrawer } from "@/upstream/shell";
import {
  clampColumnWidth,
  DEFAULT_COLUMN_WIDTH,
  INBOX_PHONE_VIEWPORT_QUERY,
  MD_VIEWPORT_QUERY,
  COMPACT_VIEWPORT_QUERY as UNDER_1280_QUERY,
  useAgentWorkspace,
  useColumnEdges,
  useInboxFillsViewport,
  useKeyboardFit,
  useMediaQuery,
  useWorkspaceDocumentLinks,
} from "@/upstream/shell";
import { ForkIssueFallback, IssueFrameFallback, IssuePageFallback } from "./page-fallbacks";
import { type PageLayout, useCurrentRoute } from "./page-layout";
import { useDetailsDrawer } from "./use-details-drawer";
import { pageIdentityOf, useFocusMainOnPageChange } from "./use-focus-main";
import { type ShellPreferences, useShellPreferences } from "./use-shell-preferences";

/** The frame the current page gets on this viewport, with the reader's choices. */
export interface ShellLayout {
  pathname: string;
  /** The history entry's key. */
  entry: string;
  preferences: ShellPreferences;
  /** Below 768 px: a top bar, the navigation in a drawer, and no room for the issue frame's rail. */
  compact: boolean;
  /** 1280 px and wider: the margin is a column beside main, as upstream draws it. */
  marginBeside: boolean;
  /** The reader draws the new (outline) issue page, by their choice or the address's. */
  newIssuePage: boolean;
  /** The outline issue page frames itself. */
  issueFrame: boolean;
  /** The fork's issue page draws the issue (its flag), with the margin in its own panel. */
  forkIssuePage: boolean;
  /** What main shows while the page's code loads. */
  pageFallback: () => ReactNode;
  /** The navigation is a drawer, not a sidebar. */
  inDrawer: boolean;
  fillsViewport: boolean;
  flush: boolean;
  /** The page is an issue's Threads tab, whose list ends at the page's foot. */
  threadsTab: boolean;
  hasMargin: boolean;
  onInbox: boolean;
  project: string | undefined;
  /** The agents' live views: the panes the address shows and the column of the open ones. */
  workspace: AgentWorkspace;
  agents: AgentColumn;
  /** The drawer of an issue page: Details in the issue frame, the comments on the fork's page. */
  detailsDrawer: MarginDrawer | undefined;
  mainRef: RefObject<HTMLElement | null>;
}

/** The open agents' column beside the panes, or on a narrow screen the sheet the top bar opens. */
export interface AgentColumn {
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  width: number;
  setWidth: (width: number) => void;
  sheetOpen: boolean;
  setSheetOpen: (open: boolean) => void;
  sheetTrigger: RefObject<HTMLButtonElement | null>;
}

/** The column's width and fold, which last as long as the shell, and its sheet. */
function useAgentColumn(workspace: AgentWorkspace, compact: boolean): AgentColumn {
  const [hidden, setHidden] = useState(false);
  const [width, setWidth] = useState<number>(DEFAULT_COLUMN_WIDTH);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetTrigger = useRef<HTMLButtonElement>(null);
  if (sheetOpen && (!workspace.shown || !compact)) setSheetOpen(false);
  return {
    hidden,
    setHidden,
    width,
    setWidth: (next) => setWidth(clampColumnWidth(next)),
    sheetOpen,
    setSheetOpen,
    sheetTrigger,
  };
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

/** How the fork's issue page sits in the shell, in place of what its route asks for upstream's. */
const FORK_ISSUE_LAYOUT = {
  fillsViewport: true,
  flush: true,
  margin: false,
  outlineFrame: false,
} as const satisfies PageLayout;

/**
 * The current page's layout on this viewport. It also fits main to the on-screen keyboard and
 * moves focus to main when another page opens.
 */
export function useShellLayout(login: string): ShellLayout {
  const { pathname } = useAddress();
  const { route, newIssuePage } = useCurrentRoute();
  const forkIssuePage = useFlag("new-issue-page") && route?.layout?.issue !== undefined;
  const layout: PageLayout = { ...route?.layout, ...(forkIssuePage ? FORK_ISSUE_LAYOUT : {}) };
  const preferences = useShellPreferences();
  const issueFrame = newIssuePage && layout.outlineFrame === true;
  const compact = !useMediaQuery(MD_VIEWPORT_QUERY);
  const marginBeside = !useMediaQuery(UNDER_1280_QUERY);
  // Below 1280 px the workspace shows one pane, and its open agents in a sheet.
  const workspace = useAgentWorkspace(login, !marginBeside);
  useWorkspaceDocumentLinks(workspace.navigation);
  const agents = useAgentColumn(workspace, !marginBeside);
  // Upstream's Inbox also fills it below the reading pane's width while the reader has a row open.
  const upstreamInboxFills = useInboxFillsViewport();
  const newInboxFills = useInboxFillsWindow();
  // Done is upstream's whole Inbox, so it fills by upstream's rule.
  const doneShown = useDoneShown();
  const newInbox = useFlag("new-inbox") && !doneShown;
  const detailsDrawer = useDetailsDrawer(issueFrame || forkIssuePage, layout.issue);
  const threadsTab = !issueFrame && layout.fillsViewport === "threads-tab";
  const oneColumn = useMediaQuery(INBOX_PHONE_VIEWPORT_QUERY);
  const fillsViewport =
    layout.fillsViewport === true ||
    (threadsTab && !oneColumn) ||
    (layout.fillsViewport === "reading-pane" && (newInbox ? newInboxFills : upstreamInboxFills));
  const mainRef = useRef<HTMLElement | null>(null);
  useKeyboardFit(mainRef, fillsViewport);
  // The floats over the page keep to main's column.
  useColumnEdges(mainRef, true);
  // Moving between agents in the workspace stays on one page.
  const identityPath = workspace.shown ? routes.agents.workspace.path : pathname;
  const entry = usePageEntry();
  useFocusMainOnPageChange(mainRef, pageIdentityOf(layout, identityPath), entry, workspace.shown);
  return {
    pathname,
    entry: entry.key,
    preferences,
    compact,
    marginBeside,
    newIssuePage,
    issueFrame,
    forkIssuePage,
    pageFallback: forkIssuePage ? ForkIssueFallback : pageFallbackOf(issueFrame, layout.issue),
    inDrawer: compact || issueFrame,
    fillsViewport,
    flush: layout.flush === true,
    threadsTab,
    hasMargin: layout.margin === true,
    onInbox: layout.inbox === true,
    project: layout.project,
    workspace,
    agents,
    detailsDrawer,
    mainRef,
  };
}
