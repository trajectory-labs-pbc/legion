import {
  askIssueKey,
  buildDispatchReference,
  INBOX_REPLY_BOX,
  type InboxListRow,
  itemRoute,
  outsideAskCard,
  PANE_READER_MOVE,
  PANE_SCROLLER_SELECTOR,
  ROW_ATTRIBUTE,
  ROW_SELECTOR,
  ROW_SNOOZE_SELECTOR,
  rowId,
  threadReferenceRoute,
} from "@/upstream/logic/inbox";
import type { ListedRow } from "./row";

/** What a row's copy keys copy: its `dispatch://` reference, as upstream's Copy reference gives
 *  it, and its issue's key. An Agent row has neither, and a row on a document has no key. */
export interface RowReferences {
  reference: string | undefined;
  issueKey: string | undefined;
}

export function rowReferences(row: ListedRow): RowReferences {
  if (row.kind === "ask") {
    const route = itemRoute("ask", row.ask, row.ask.document);
    return {
      reference: route === undefined ? undefined : buildDispatchReference(route),
      issueKey: askIssueKey(row.ask) ?? undefined,
    };
  }
  const route = threadReferenceRoute(row.thread);
  return {
    reference: route === undefined ? undefined : buildDispatchReference(route),
    issueKey: route !== undefined && "key" in route ? route.key : undefined,
  };
}

/** The row of `rows` that the marked row holding `element` stands for (`rowMark`), if any. */
export function markedRow(
  rows: readonly InboxListRow[],
  element: Element | null
): InboxListRow | undefined {
  const id = element?.closest(ROW_SELECTOR)?.getAttribute(ROW_ATTRIBUTE);
  return id === null || id === undefined ? undefined : rows.find((row) => rowId(row) === id);
}

/** Whether a key the Inbox gives a row is the Inbox's: not while the focus is in an ask the reader
 *  is answering, whose own controls hold the keys. */
export const rowKeysReach: () => boolean = outsideAskCard;

/** The Snooze of the pane's head, which `h` moves the focus to. */
export const paneSnooze = (pane: HTMLElement | null): HTMLElement | null =>
  pane?.querySelector<HTMLElement>(ROW_SNOOZE_SELECTOR) ?? null;

/** The reply box of the thread the pane shows, once the pane draws it. */
export const paneReplyBox = (pane: HTMLElement | null): HTMLElement | null =>
  pane?.querySelector<HTMLElement>(INBOX_REPLY_BOX) ?? null;

export const paneScroller = (pane: HTMLElement | null): HTMLElement | null =>
  pane?.querySelector<HTMLElement>(PANE_SCROLLER_SELECTOR) ?? null;

/** Scrolls the pane as upstream's keys do, by most of its height or to an end. The pane hears that
 *  the reader moved it, so it stops holding its place on the question. */
export function scrollPane(scroller: HTMLElement, to: "down" | "up" | "start" | "end"): void {
  scroller.dispatchEvent(new Event(PANE_READER_MOVE));
  const page = scroller.clientHeight * 0.875;
  if (to === "down") scroller.scrollTop += page;
  else if (to === "up") scroller.scrollTop -= page;
  else scroller.scrollTop = to === "start" ? 0 : scroller.scrollHeight;
}
