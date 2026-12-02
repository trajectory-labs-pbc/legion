import { clampPaneWidth, DEFAULT_PANE_WIDTH, usePaneWidth } from "@/upstream/logic/inbox";

/** The reading pane's first share and the step of one arrow key, upstream's
 *  (`PaneDivider.tsx`, which copies.json pins); `clampPaneWidth` holds it to 30 % to 80 %. */
export const PANE_SHARE = { first: DEFAULT_PANE_WIDTH, step: 0.02 } as const;

/** The pane's share as upstream's Inbox keeps it for the browser, so the two Inboxes share it;
 *  a new share is held to its bounds. */
export function usePaneShare(): [number, (next: number) => void] {
  const [share, setShare] = usePaneWidth();
  return [share, (next) => setShare(clampPaneWidth(next))];
}
