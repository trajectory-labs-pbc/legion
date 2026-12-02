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

/** From 1024 px the reading pane shows beside the list: with the sidebar open, a 300 px list
 *  beside a 460 px pane. Below, the row the reader opens takes the list's place. */
export const SPLIT_VIEW_QUERY = "(min-width: 64rem)";

/** The attribute a row's button carries, by which the selection finds it to keep it in view, and
 *  to give it the focus back when the row's view closes. */
export const rowMark = (id: string): Record<string, string> => ({ [ROW_ATTRIBUTE]: id });

/** A group as the list draws it: every row it holds, and the rows its fold and paging show. */
export interface DrawnGroup {
  group: { key: string; rows: readonly InboxListRow[] };
  drawn: readonly InboxListRow[];
}

/**
 * The asks whose own snooze write is out, and the pane's report of one. A folded group still
 * draws such a row and the selection stays on it, so "Snoozing…" and a refusal stay in view
 * (INB-62).
 */
export function useSnoozing(): [ReadonlySet<string>, (askId: string, live: boolean) => void] {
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
  return [snoozing, onSnoozeLive];
}

/** What the reading pane shows and how the list selects it. */
export interface ReadingPaneSelection {
  /** The selected row's id, or undefined while none is. */
  selectedId: string | undefined;
  /** The reader's pick of a row: from 1024 px `select`; below it, opens the row in place of the
   *  list as a new history entry, so the browser's Back brings the list back. */
  open: (id: string) => void;
  /** Brings the list back: through the entry `open` pushed, else to the address with no `?item=`. */
  close: () => void;
  /** Selects the row `delta` rows from the selected one, as upstream's `j` and `k` do. */
  step: (delta: 1 | -1) => void;
  /** The list's element of the selected row; null while the list draws none. */
  selectedRow: () => HTMLElement | null;
  /** The row the pane shows, which can outlive its row in the list (an unsent answer). */
  subject: InboxListRow | undefined;
  /** For the pane: the reader's answer was recorded, so the selection moves on. */
  onAnswered: (askId: string) => void;
  /** For the pane head: the reader's own Assign to me started or ended. */
  onAssignWrite: (askId: string, live: boolean) => void;
}

/**
 * The reading pane's selection, with upstream's rules unchanged (`usePaneSelection`): the address
 * keeps it in `?item=`, a link to a folded Later row opens Later, and the row of an answer not yet
 * sent or not yet decided stays in the pane. Below 1024 px nothing is selected by itself: the
 * row the reader opens is the selection, and `?item=` names it while it shows in the list's place.
 */
export function useReadingPaneSelection({
  address,
  candidates,
  groups,
  now,
  listRef,
  paneShown,
  rowsReady,
  snoozing,
  openFoldedBand,
}: {
  address: InboxListAddress;
  /** Every row the list could hold before the address narrows it, as upstream passes it. */
  candidates: readonly InboxListRow[];
  groups: readonly DrawnGroup[];
  /** The instant the list was grouped at. */
  now: number;
  listRef: RefObject<HTMLElement | null>;
  paneShown: boolean;
  /** The list holds every row it will draw: the asks' read and the threads' read have landed. */
  rowsReady: boolean;
  snoozing: ReadonlySet<string>;
  /** Opens a folded group, for an `?item=` naming one of its rows. */
  openFoldedBand: (key: string) => void;
}): ReadingPaneSelection {
  const placed = (key: string, row: InboxListRow): PlacedRow => ({
    group: key,
    row,
    section: sectionOf(row, now) ?? "human",
  });
  const listed = groups.flatMap(({ group }) => group.rows.map((row) => placed(group.key, row)));
  // Upstream's selection reads this ref inside `showing()`, during this render, so it is written
  // here, as upstream's list writes it: the rows the reader sees, in order.
  const presented = useRef<readonly PlacedRow[]>([]);
  presented.current = groups.flatMap(({ group, drawn }) =>
    drawn.map((row) => placed(group.key, row))
  );
  const selection = usePaneSelection({
    bulkSnoozing: 0,
    candidates,
    columns: paneShown,
    filter: { ...address, group: address.group === "needs-you" ? undefined : address.group },
    // A row that leaves the list while it is open in the list's place brings the list back for
    // now; the next row in its place and the "This item left your Inbox." line come later.
    leftByReader: () => false,
    onOpenRowLeft: () => undefined,
    listRef,
    // As upstream's Inbox does: an `?item=` in a folded group opens Later.
    openFoldedBand: () => openFoldedBand(LATER_GROUP_KEY),
    pane: true,
    presented,
    rowsReady,
    snoozing,
  });
  return {
    selectedId: selection.id,
    open: selection.open,
    close: selection.close,
    step: selection.step,
    selectedRow: selection.selectedRow,
    subject: selection.showing(listed),
    onAnswered: (askId) => {
      // As upstream's: beside the list or in its place, the next row takes the answered one's.
      if (selection.selectedNow.current === askId) {
        selection.select(selection.nextAfterSelected());
      }
    },
    // Upstream's Inbox counts it only for `leftByReader`, which this Inbox does not read yet.
    onAssignWrite: () => undefined,
  };
}
