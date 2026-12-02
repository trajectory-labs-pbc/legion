import { useInboxFillsViewport, useMediaQuery } from "@/upstream/shell";

/** From 1024 px the reading pane shows beside the list, a 300 px list beside it with the sidebar
 *  open; below, a row the reader opens is read in place of the list. */
export const SPLIT_VIEW_QUERY = "(min-width: 64rem)";

/** Whether the new Inbox fills the window: from 1024 px, and below while a row the reader opened
 *  is read in the list's place, as upstream's rule has it. The shell and the Inbox read this. */
export function useInboxFillsWindow(): boolean {
  const split = useMediaQuery(SPLIT_VIEW_QUERY);
  const opened = useInboxFillsViewport();
  return split || opened;
}
