import { createContext, useContext } from "react";

/** Whether the record's title is out of view, so its header's bar names the record (IV4). Outside
 *  a `RecordView`, as on a conversation that opens at its newest turn, it is out from the start. */
export const RecordTitleOutContext = createContext(true);

/** Whether this record's title has left its scroller. */
export function useRecordTitleOut(): boolean {
  return useContext(RecordTitleOutContext);
}

/** A record's page (IV1): the header's row over the body, and from 1024 px the panel's column at
 *  the right. `RecordView` and the record's skeleton (ES4) both draw these, so nothing moves when
 *  the record lands. */
export const recordFrameClass =
  "grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto]";

/** The panel's column from 1024 px: 280 px, a line at its left, from the header's top down. */
export const recordPanelColumnClass =
  "col-start-2 row-span-2 row-start-1 w-70 min-w-0 overflow-y-auto border-l border-border";

/** The body, which scrolls on its own; the text box and an outline beside it. Its items keep their
 *  own height (`items-start`): stretched to the body's, the text would overflow its box and scroll
 *  past the body's bottom padding, so the last lines would meet the foot. */
export const recordBodyClass =
  "col-start-1 row-start-2 flex min-h-0 min-w-0 items-start gap-8 overflow-y-auto px-gutter py-6";

/** A record's frame that holds an outline: a container, so the outline asks the room the record
 *  has, which an open margin narrows, and not the viewport's. */
export const recordOutlineFrameClass = "@container/record";

/** The outline's column beside the text, 224 px, where the record keeps the text at least 640 px
 *  beside it: 24 + 640 + 32 + 224 + 24 = 944 px. Wider, the text grows to its 720 px measure. */
export const recordOutlineClass = "hidden w-56 shrink-0 @min-[59rem]/record:flex";

/** The text beside an outline, which never narrows it under 640 px. */
export const recordOutlineTextClass = "@min-[59rem]/record:min-w-160";

/** What stands in for the outline where it has no room, such as a Contents menu. */
export const recordOutlineElsewhereClass = "@min-[59rem]/record:hidden";
