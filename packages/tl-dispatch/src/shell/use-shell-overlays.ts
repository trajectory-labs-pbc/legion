import { type RefObject, useCallback, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NAV_DESTINATIONS } from "@/commands/destinations";
import { type ShortcutsSheetState, useShortcutsSheet } from "@/commands/use-shortcuts-sheet";
import { usePageNavigate } from "@/navigation/hooks";
import { pageHref } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import { armBarFor, armHandOff, endPressOnLeaving, type ShellNavigation } from "@/upstream/shell";
import { useGlobalCommands } from "./global-commands";
import type { ShellLayout } from "./use-shell-layout";

/** What opens over the page, and the global commands that open it. */
interface ShellOverlays {
  navigationOpen: boolean;
  openNavigation: () => void;
  closeNavigation: () => void;
  /** The control that puts the navigation away: the drawer focuses it when it opens. */
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  sidebarRef: RefObject<HTMLElement | null>;
  /** The folded sidebar's Show sidebar button. */
  openerRef: RefObject<HTMLButtonElement | null>;
  /** A page's way to the navigation: the issue frame's where its icon rail does not fit, and the
   *  Inbox's on a phone. */
  shellNavigation: ShellNavigation | undefined;
  /** The Inbox on a phone draws its own bar, whose control opens the navigation, in place of the
   *  shell's top bar. Until that bar is drawn (a load, a failed read, a fallback) the top bar stays. */
  pageBar: boolean;
  searchOpen: boolean;
  closeSearch: () => void;
  createOpen: boolean;
  closeCreate: () => void;
  flagsOpen: boolean;
  setFlagsOpen: (open: boolean) => void;
  inboxDrawerOpen: boolean;
  closeInboxDrawer: () => void;
  shortcuts: ShortcutsSheetState;
  openShortcuts: () => void;
}

/** Holds the overlays' state and registers the global commands they feed. */
export function useShellOverlays(
  shell: ShellLayout,
  signOut: (() => void) | undefined
): ShellOverlays {
  const navigate = usePageNavigate();
  const goTo: typeof navigate = (page, ...[target]) => {
    // A press on the page left behind no longer takes the focus once its answer comes.
    if (pageHref(page, target?.params) !== shell.pathname) endPressOnLeaving();
    navigate(page, ...[target]);
  };
  const { preferences, detailsDrawer } = shell;
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [inboxDrawerOpen, setInboxDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [flagsOpen, setFlagsOpen] = useState(false);
  const shortcuts = useShortcutsSheet();
  const { setOpen: setShortcutsOpen } = shortcuts;
  // A context value: a new function each render would redraw every reader.
  const openShortcuts = useCallback(() => setShortcutsOpen(true), [setShortcutsOpen]);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  // How many of the page's own controls that open the navigation are drawn now.
  const [pageControls, setPageControls] = useState(0);
  const hold = useCallback(() => {
    setPageControls((count) => count + 1);
    return () => setPageControls((count) => count - 1);
  }, []);
  const inboxOnPhone = shell.onInbox && shell.compact;
  const shellNavigation = useMemo<ShellNavigation | undefined>(
    () =>
      (shell.issueFrame && shell.compact) || inboxOnPhone
        ? { hold, onOpen: () => setNavigationOpen(true), open: navigationOpen }
        : undefined,
    [hold, inboxOnPhone, navigationOpen, shell.issueFrame, shell.compact]
  );
  const routeProject = shell.project;
  // The navigation drawer lets the global keys through, so each action closes it first.
  const closing =
    <Args extends unknown[]>(run: (...args: Args) => void) =>
    (...args: Args) => {
      setNavigationOpen(false);
      run(...args);
    };
  useGlobalCommands({
    openFlags: closing(() => setFlagsOpen(true)),
    openSearch: closing(() => setSearchOpen(true)),
    toggleShortcuts: shortcuts.toggle,
    createIssue: closing(() => setCreateOpen(true)),
    goTo: closing((destination) => goTo(NAV_DESTINATIONS[destination].route)),
    openDocuments:
      routeProject === undefined
        ? undefined
        : closing(() => goTo(routes.project.documents, { params: { key: routeProject } })),
    openAnswers: closing(() => goTo(routes.inbox.home, { search: { show: "done" } })),
    // The page itself says when this deployment does not serve it.
    openMachineLogins: closing(() => goTo(routes["machine-login"].machine)),
    signOut: signOut && closing(signOut),
    toggleInboxDrawer: shell.onInbox
      ? undefined
      : closing(() => setInboxDrawerOpen((open) => !open)),
    toggleSidebar: shell.inDrawer
      ? undefined
      : closing(() => {
          const folding = !preferences.sidebarHidden;
          // When the toggle removes the focused element, the focus moves to the toggle button it draws.
          const leaving = folding ? sidebarRef.current : openerRef.current;
          const focused = document.activeElement;
          const handOff = leaving?.contains(focused) === true;
          const panes = shell.workspace.area.current?.parentElement;
          // The fold can take the focused pane control away at the same viewport.
          if (shell.workspace.shown && focused !== null && panes?.contains(focused)) {
            armHandOff(focused, panes);
          }
          // A bar the fold narrows keeps its focused control in More.
          armBarFor(focused);
          flushSync(() => preferences.setSidebarHidden(folding));
          if (handOff) (folding ? openerRef : closeButtonRef).current?.focus();
        }),
    toggleMargin:
      detailsDrawer !== undefined
        ? {
            // The fork's issue page keeps its properties on the page: its drawer is the comments.
            label: shell.forkIssuePage ? "Open or close comments" : "Open or close Details",
            // Upstream's Details (`Margin.tsx`) takes the focus to its Close and gives it back.
            effect: "moves the reader",
            run: closing(() => detailsDrawer.setOpen(!detailsDrawer.open, "reader")),
          }
        : shell.marginBeside && shell.hasMargin
          ? {
              run: closing(() => {
                armBarFor(document.activeElement);
                preferences.setMarginHidden(!preferences.marginHidden);
              }),
            }
          : undefined,
  });
  return {
    navigationOpen,
    openNavigation: () => setNavigationOpen(true),
    closeNavigation: () => setNavigationOpen(false),
    closeButtonRef,
    sidebarRef,
    openerRef,
    shellNavigation,
    pageBar: inboxOnPhone && pageControls > 0,
    searchOpen,
    closeSearch: () => setSearchOpen(false),
    createOpen,
    closeCreate: () => setCreateOpen(false),
    flagsOpen,
    setFlagsOpen,
    inboxDrawerOpen,
    closeInboxDrawer: () => setInboxDrawerOpen(false),
    shortcuts,
    openShortcuts,
  };
}
