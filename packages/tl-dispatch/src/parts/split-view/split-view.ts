import { useInboxFillsViewport, useMediaQuery } from "@/upstream/shell";

/** From 1024 px the reading pane shows beside the list, a 300 px list beside it with the sidebar
 *  open; below, a row the reader opens is read in place of the list. */
export const SPLIT_VIEW_QUERY = "(min-width: 64rem)";

export function useInboxFillsWindow(): boolean {
  const split = useMediaQuery(SPLIT_VIEW_QUERY);
  const opened = useInboxFillsViewport();
  return split || opened;
}
