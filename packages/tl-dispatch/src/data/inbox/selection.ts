import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import {
  type InboxListRow,
  LATER_GROUP_KEY,
  PANE_SCROLLER_SELECTOR,
  type PlacedRow,
  ROW_ATTRIBUTE,
  sectionOf,
  usePaneSelection,
  useReadingViewLanding,
} from "@/upstream/logic/inbox";
import type { InboxListAddress } from "./list";

export type { InboxListRow } from "@/upstream/logic/inbox";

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

/**
 * The asks the reader wrote to from this Inbox, a snooze or an Assign to me, as upstream's Inbox
 * keeps them: by the render their write ended after, `null` while it is out. A row such a write
 * takes out of the list is the reader's own move. `drop`, run after the selection has settled on
 * a render, lets go of each write that ended before it, so a row the write left in the list that
 * later leaves by itself is said to have left.
 */
function useOwnWrites(): {
  has: (askId: string) => boolean;
  mark: (askId: string, live: boolean) => void;
  drop: () => void;
} {
  const written = useRef(new Map<string, number | null>());
  const renders = useRef(0);
  renders.current += 1;
  const thisRender = renders.current;
  // An ended write renders the list again, so its mark never waits on a later read, which
  // might be the one that takes the row away by itself.
  const [, setEnded] = useState(0);
  const mark = useCallback((askId: string, live: boolean) => {
    if (live) {
      written.current.set(askId, null);
      return;
    }
    if (written.current.get(askId) !== null) return;
    written.current.set(askId, renders.current);
    setEnded((count) => count + 1);
  }, []);
  return {
    has: (askId) => written.current.has(askId),
    mark,
    drop: () => {
      for (const [askId, ended] of written.current) {
        if (ended !== null && ended < thisRender) written.current.delete(askId);
      }
    },
  };
}

/** What the reading pane shows and how the list selects it. */
export interface ReadingPaneSelection {
  /** The selected row's id, or undefined while none is. */
  selectedId: string | undefined;
  /** The reader's pick of a row: from 1024 px `select`; below it, opens the row in place of the
   *  list as a new history entry, so the browser's Back brings the list back, and the row's
   *  scroller takes the focus once drawn, as upstream's view lands it. */
  open: (id: string) => void;
  /** Brings the list back: through the entry `open` pushed, else to the address with no `?item=`. */
  close: () => void;
  /** Selects the row `delta` rows from the selected one, as upstream's `j` and `k` do; in the
   *  list's place the next row starts at its top. */
  step: (delta: 1 | -1) => void;
  /** Whether a row is `delta` rows from the selected one. */
  canStep: (delta: 1 | -1) => boolean;
  /** Escape in the list's place: from a text box or a control of the row, the focus goes to
   *  its scroller, as upstream's view does; from there, or from its head, the list comes back. */
  leave: () => void;
  /** The list's element of the selected row; null while the list draws none. */
  selectedRow: () => HTMLElement | null;
  /** The pane's scroller; null while the pane draws no row. */
  scroller: () => HTMLElement | null;
  /** The row the pane shows, which can outlive its row in the list (an unsent answer). */
  subject: InboxListRow | undefined;
  /** For the pane: the reader's answer was recorded, so the selection moves on. */
  onAnswered: (askId: string) => void;
  /** For the pane head: the reader's own Assign to me started or ended. */
  onAssignWrite: (askId: string, live: boolean) => void;
  /** For the pane head: the reader's own snooze started or ended. */
  onSnoozeLive: (askId: string, live: boolean) => void;
}

/**
 * The reading pane's selection, with upstream's rules unchanged (`usePaneSelection`): the address
 * keeps it in `?item=`, a link to a folded Later row opens Later, and the row of an answer not yet
 * sent or not yet decided stays in the pane. Below 1024 px nothing is selected by itself: the
 * row the reader opens is the selection, and `?item=` names it while it shows in the list's place.
 * A row the reader's own answer, snooze or Assign to me takes out of the list hands the pane to
 * the next row; one that leaves by itself while it is read in the list's place brings the list
 * back at its place, and calls `onOpenRowLeft`.
 */
export function useReadingPaneSelection({
  address,
  candidates,
  groups,
  now,
  listRef,
  paneRef,
  paneShown,
  rowsReady,
  snoozing,
  onSnoozeLive,
  onOpenRowLeft,
  openFoldedBand,
}: {
  address: InboxListAddress;
  /** Every row the list could hold before the address narrows it, as upstream passes it. */
  candidates: readonly InboxListRow[];
  groups: readonly DrawnGroup[];
  /** The instant the list was grouped at. */
  now: number;
  listRef: RefObject<HTMLElement | null>;
  /** The pane, beside the list or in its place. */
  paneRef: RefObject<HTMLElement | null>;
  paneShown: boolean;
  /** The list holds every row it will draw: the asks' read and the threads' read have landed. */
  rowsReady: boolean;
  snoozing: ReadonlySet<string>;
  /** Counts an ask's snooze write as out or ended (`useSnoozing`). */
  onSnoozeLive: (askId: string, live: boolean) => void;
  /** Below 1024 px, the row read in the list's place left the list by itself. */
  onOpenRowLeft: (id: string) => void;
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
  const own = useOwnWrites();
  const { mark } = own;
  // Stable, as the pane's head re-registers a live write on each new callback.
  const markSnooze = useCallback(
    (askId: string, live: boolean) => {
      mark(askId, live);
      onSnoozeLive(askId, live);
    },
    [mark, onSnoozeLive]
  );
  const answered = useRef<string | null>(null);
  const selection = usePaneSelection({
    bulkSnoozing: 0,
    candidates,
    columns: paneShown,
    filter: { ...address, group: address.group === "needs-you" ? undefined : address.group },
    leftByReader: (id) => own.has(id) || answered.current === id,
    onOpenRowLeft,
    listRef,
    // As upstream's Inbox does: an `?item=` in a folded group opens Later.
    openFoldedBand: () => openFoldedBand(LATER_GROUP_KEY),
    pane: true,
    presented,
    rowsReady,
    snoozing,
  });
  // After the selection has settled on this render: its effect is declared first.
  useEffect(() => own.drop());
  const open = useReadingViewLanding({
    columns: paneShown,
    open: selection.open,
    openId: selection.id,
    reach: (element, act) => act(element),
    viewRef: paneRef,
  });
  const scroller = () =>
    paneRef.current?.querySelector<HTMLElement>(PANE_SCROLLER_SELECTOR) ?? null;
  return {
    selectedId: selection.id,
    open,
    close: selection.close,
    // As upstream's view: its scroller outlives the row, so it goes to the top before the step.
    step: (delta) => {
      const box = paneShown ? null : scroller();
      if (box !== null) box.scrollTop = 0;
      selection.step(delta);
    },
    canStep: (delta) => selection.neighbour(delta) !== undefined,
    leave: () => {
      const box = scroller();
      const active = document.activeElement;
      if (box !== null && active !== null && active !== box && box.contains(active)) box.focus();
      else selection.close();
    },
    selectedRow: selection.selectedRow,
    scroller,
    subject: selection.showing(listed),
    onAnswered: (askId) => {
      answered.current = askId;
      // As upstream's: beside the list or in its place, the next row takes the answered one's.
      if (selection.selectedNow.current === askId) {
        selection.select(selection.nextAfterSelected());
      }
    },
    onAssignWrite: mark,
    onSnoozeLive: markSnooze,
  };
}
