import { createContext, type ReactNode, useContext } from "react";

/** What the frame puts at the start of a page's header bar, before its first part: the folded
 *  sidebar's Show sidebar (FR5). Left out, a header draws nothing there. */
export const HeaderStartContext = createContext<ReactNode>(null);

/** The frame's control at the start of this page's header bar, or nothing. */
export function useHeaderStart(): ReactNode {
  return useContext(HeaderStartContext);
}
