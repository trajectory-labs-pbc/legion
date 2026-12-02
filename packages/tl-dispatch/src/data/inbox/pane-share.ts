import { clampPaneWidth, DEFAULT_PANE_WIDTH, usePaneWidth } from "@/upstream/logic/inbox";

/** The reading pane's share of the width: upstream's first share and bounds, and the step of one
 *  arrow key (`PaneDivider.tsx`, which copies.json pins). */
export const PANE_SHARE = { first: DEFAULT_PANE_WIDTH, min: 0.3, max: 0.8, step: 0.02 } as const;

/** The pane's share as upstream's Inbox keeps it for the browser, so the two Inboxes share it;
 *  a new share is held to its bounds. */
export function usePaneShare(): [number, (next: number) => void] {
  const [share, setShare] = usePaneWidth();
  return [share, (next) => setShare(clampPaneWidth(next))];
}
