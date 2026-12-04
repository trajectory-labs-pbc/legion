import {
  askIssueKey,
  buildDispatchReference,
  type InboxListRow,
  itemRoute,
  ROW_ATTRIBUTE,
  ROW_SELECTOR,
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
