import type { ReactNode } from "react";

import { usePlainHeadline } from "@/upstream/data-hooks";
import type { InboxListRow } from "@/upstream/logic/inbox";
import { type RowText, rowText } from "./row";

/**
 * A row's words, with its stored markdown read as plain words, as upstream reads a line that can
 * hold no markup: no syntax stays, and each reference reads as its target's name. Until the
 * reading answers, the line keeps its words as `rowText` gives them. `reads` draws nothing; the
 * row mounts it beside its line.
 */
export function usePlainRowText(row: InboxListRow): RowText & { reads: ReactNode } {
  const text = rowText(row);
  const { markdown } = text;
  const plain = usePlainHeadline(markdown?.tree, markdown?.markdown, {
    firstLine: true,
    source: markdown?.source,
  });
  const words = plain.text?.text;
  if (markdown === undefined || words === undefined || words === "") {
    return { ...text, reads: plain.reads };
  }
  return { ...text, [markdown.line]: words, reads: plain.reads };
}
