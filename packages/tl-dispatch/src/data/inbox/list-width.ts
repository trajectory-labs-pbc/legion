import { DEFAULT_LIST_WIDTH, MARGIN_WIDTH_STEP, useListWidth } from "@/upstream/logic/inbox";

/** The list's first width beside the reading pane and the step of one arrow key, in px, upstream's
 *  (`PaneDivider.tsx`, which copies.json pins). */
export const LIST_WIDTH = { first: DEFAULT_LIST_WIDTH, step: MARGIN_WIDTH_STEP } as const;

/** The list's width as upstream's Inbox keeps it for the browser, so the two Inboxes share it. */
export { useListWidth };
