import { type RefObject, useCallback, useRef, useState } from "react";

import {
  type InboxListRow,
  LATER_GROUP_KEY,
  type PlacedRow,
  ROW_ATTRIBUTE,
  sectionOf,
  usePaneSelection,
} from "@/upstream/logic/inbox";
import type { InboxListAddress } from "./list";

export type { InboxListRow } from "@/upstream/logic/inbox";

/** The attribute a row carries, by which the selection finds it to keep it in view. */
export const rowMark = (id: string): Record<string, string> => ({ [ROW_ATTRIBUTE]: id });

/** A group as the list draws it: every row it holds, and the rows its fold and paging show. */
export interface DrawnGroup {
  key: string;
  rows: readonly InboxListRow[];
  drawn: readonly InboxListRow[];
}

/** What the reading pane shows and how the list selects it. */
export interface ReadingPaneSelection {
  /** The selected row's id, or undefined while none is. */
  selectedId: string | undefined;
  select: (id: string) => void;
  /** The row the pane shows, which can outlive its row in the list (an unsent answer). */
  subject: InboxListRow | undefined;
  /** For the pane: the reader's answer was recorded, so the selection moves on. */
  onAnswered: (askId: string) => void;
  /** For the pane: whether an ask's snooze write is out. */
  onSnoozeLive: (askId: string, live: boolean) => void;
}

/**
 * The reading pane's selection, with upstream's rules unchanged (`usePaneSelection`): the address
 * keeps it in `?item=`, a link to a folded Later row opens Later, and the row of an answer not yet
 * sent or not yet decided stays in the pane. Without the pane there is no selection.
 */
export function useReadingPaneSelection({
  address,
  groups,
  now,
  listRef,
  paneShown,
  folded,
  toggleFold,
}: {
  address: InboxListAddress;
  groups: readonly DrawnGroup[];
  /** The instant the list was grouped at. */
  now: number;
  listRef: RefObject<HTMLElement | null>;
  paneShown: boolean;
  folded: ReadonlySet<string>;
  toggleFold: (key: string) => void;
}): ReadingPaneSelection {
  const [snoozing, setSnoozing] = useState<ReadonlySet<string>>(() => new Set());
  const onSnoozeLive = useCallback((askId: string, live: boolean) => {
    setSnoozing((current) => {
      if (current.has(askId) === live) return current;
      const next = new Set(current);
      if (live) next.add(askId);
      else next.delete(askId);
      return next;
    });
  }, []);
  const placed = (key: string, row: InboxListRow): PlacedRow => ({
    group: key,
    row,
    section: sectionOf(row, now) ?? "human",
  });
  const listed = groups.flatMap(({ key, rows }) => rows.map((row) => placed(key, row)));
  // Written on each render, as upstream's list writes it: the rows the reader sees, in order.
  const presented = useRef<readonly PlacedRow[]>([]);
  presented.current = groups.flatMap(({ key, drawn }) => drawn.map((row) => placed(key, row)));
  const later = folded.has(LATER_GROUP_KEY);
  const selection = usePaneSelection({
    bulkSnoozing: 0,
    candidates: listed.map(({ row }) => row),
    filter: { ...address, group: address.group === "needs-you" ? undefined : address.group },
    listRef,
    openFoldedBand: useCallback(() => {
      if (later) toggleFold(LATER_GROUP_KEY);
    }, [later, toggleFold]),
    paneShown,
    presented,
    snoozing,
  });
  const subject = selection.showing(listed);
  return {
    selectedId: selection.id,
    select: selection.select,
    subject,
    onAnswered: (askId) => {
      if (paneShown && selection.selectedNow.current === askId) {
        selection.select(selection.nextAfterSelected());
      }
    },
    onSnoozeLive,
  };
}
