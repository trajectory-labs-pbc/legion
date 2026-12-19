import { type RefObject, useEffect, useRef } from "react";
import { focusPageMain, hasPaneFocus } from "@/upstream/shell";

import type { PageLayout } from "./page-layout";

/** One page for focus: an issue's tabs are one page, and so are a project's views. */
export function pageIdentityOf(layout: PageLayout, pathname: string): string {
  return layout.issue ?? layout.project ?? pathname;
}

/** The history entry the shell is at (`usePageEntry`). */
export interface PageEntry {
  key: string;
  continuesExpired: boolean;
}

/**
 * Moves focus to `main` when another page opens, so a screen reader starts on it. Only a move to
 * another entry counts: another tab's stored preference can change the page at the same entry.
 */
export function useFocusMainOnPageChange(
  main: RefObject<HTMLElement | null>,
  identity: string,
  entry: PageEntry,
  workspaceShown: boolean
): void {
  const shown = useRef(identity);
  const at = useRef(entry.key);
  const { continuesExpired, key } = entry;
  useEffect(() => {
    const pageChanged = shown.current !== identity;
    const navigated = at.current !== key;
    shown.current = identity;
    at.current = key;
    if (!pageChanged || !navigated || continuesExpired) return;
    // The reader moving between agents keeps the focus in their pane.
    if (workspaceShown && hasPaneFocus()) return;
    focusPageMain(main.current);
  }, [continuesExpired, identity, key, main, workspaceShown]);
}
