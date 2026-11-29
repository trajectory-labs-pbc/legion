import { useLocation } from "react-router-dom";

/** What the move to this page carried beside its address, the history entry's state: what the
 *  page that moved here handed over, for the page to read and check. Its own module, so only the
 *  pages that read it carry it. */
export function usePageState(): unknown {
  return useLocation().state as unknown;
}
