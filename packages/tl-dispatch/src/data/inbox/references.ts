import {
  answeredReferenceRoute,
  askIssueKey,
  buildDispatchReference,
  type InboxListRow,
  itemRoute,
  outsideAskCard,
  ROW_ATTRIBUTE,
  ROW_SELECTOR,
  ROW_SNOOZE_SELECTOR,
  rowId,
  threadReferenceRoute,
} from "@/upstream/logic/inbox";

/** What a row's copy keys copy: its `dispatch://` reference, as upstream's Copy reference gives
 *  it, and its issue's key. An Agent row has neither, and a row on a document has no key. */
export interface RowReferences {
  reference: string | undefined;
  issueKey: string | undefined;
}

export function rowReferences(row: InboxListRow): RowReferences {
  if (row.kind === "answered") {
    const route = answeredReferenceRoute(row.answered);
    return {
      reference: route === undefined ? undefined : buildDispatchReference(route),
      issueKey: row.answered.entries[0].owner.issue?.key,
    };
  }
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
