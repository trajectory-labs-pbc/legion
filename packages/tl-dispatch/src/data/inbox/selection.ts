import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import {
  AskAssignWritesContext,
  AskHandOnWritesContext,
  AskSnoozeContext,
  type InboxListRow,
  LATER_GROUP_KEY,
  PANE_SCROLLER_SELECTOR,
  type PlacedRow,
  ROW_ATTRIBUTE,
  sectionOf,
  useInboxWrites,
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
 * The asks whose snooze write is out, from the Inbox's own snooze writes (`InboxAskWrites`). A
 * folded group still draws such a row and the selection stays on it, so "Snoozing…" and a
 * refusal stay in view (INB-62).
 */
export function useSnoozing(): ReadonlySet<string> {
  return useInboxWrites(AskSnoozeContext).out;
}

const NONE: ReadonlySet<string> = new Set();
// Module constants: upstream's selection lists drawUndrawnRow in an effect's dependencies.
const DRAWS_NOTHING = () => () => undefined;
const NEVER = () => false;

/** Marks each ask while the Inbox's snooze, Assign to me or hand-on write of it is live, and
 *  ends the mark once it no longer is, read after each commit as upstream's Inbox reads them. */
function useAskWritesLive(mark: (askId: string, live: boolean) => void): void {
  const snoozes = useInboxWrites(AskSnoozeContext).live;
  const assigns = useInboxWrites(AskAssignWritesContext).live;
  const handOns = useInboxWrites(AskHandOnWritesContext).live;
  const before = useRef<ReadonlySet<string>>(NONE);
  useLayoutEffect(() => {
    const live = new Set([...snoozes, ...assigns, ...handOns]);
    for (const askId of live) mark(askId, true);
    for (const askId of before.current) if (!live.has(askId)) mark(askId, false);
    before.current = live;
  }, [snoozes, assigns, handOns, mark]);
}

/**
 * The rows the reader wrote to from this Inbox, a snooze, an Assign to me or a dismiss, as
 * upstream's Inbox keeps them: by the render their write ended after, `null` while it is out. A
 * row such a write takes out of the list is the reader's own move. `drop`, run after the selection
 * has settled on a render, lets go of each write that ended before it, so a row the write left in
 * the list that later leaves by itself is said to have left.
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

/** How the list's keys find the parts of the Inbox's pane. */
export const INBOX_PANE_PARTS = {
  scrollerSelector: PANE_SCROLLER_SELECTOR,
  // The pane head's Open page, which upstream's `o` follows.
  openLinkSelector: "[data-inbox-owner]",
};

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
  /** Selects the row `delta` rows from the selected one, as upstream's `j` and `k` do. */
  step: (delta: 1 | -1) => void;
  /** Whether a row is `delta` rows from the selected one. */
  canStep: (delta: 1 | -1) => boolean;
  /** The list's element of the selected row; null while the list draws none. */
  selectedRow: () => HTMLElement | null;
  /** The row the pane shows, which can outlive its row in the list (an unsent answer). */
  subject: InboxListRow | undefined;
  /** For the pane: the reader's answer was recorded, so the selection moves on. */
  onAnswered: (askId: string) => void;
  /** For the row keys: the reader's own write of a row started or ended. */
  onRowWrite: (id: string, live: boolean) => void;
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
  useAskWritesLive(mark);
  const snoozing = useSnoozing();
  const answered = useRef<string | null>(null);
  const ownSendLanded = useCallback((id: string) => answered.current === id, []);
  const selection = usePaneSelection({
    // The new Inbox has no bar Snooze (bulkSnoozing, snoozeRefused), no windowed Done list
    // (drawUndrawnRow, focusUndrawnRow) and no composer send to hold (ownSendHeld). Its own
    // send is an answer: once it lands (onAnswered), its unsent text keeps the question no more.
    bulkSnoozing: NONE,
    candidates,
    columns: paneShown,
    drawUndrawnRow: DRAWS_NOTHING,
    focusUndrawnRow: NEVER,
    ownSendLanded,
    ownSendHeld: NEVER,
    region: listRef,
    snoozeRefused: NEVER,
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
  return {
    selectedId: selection.id,
    open,
    close: selection.close,
    step: (delta) => {
      const next = selection.neighbour(delta);
      if (next !== undefined) selection.select(next);
    },
    canStep: (delta) => selection.neighbour(delta) !== undefined,
    selectedRow: selection.selectedRow,
    subject: selection.showing(listed),
    onAnswered: (askId) => {
      answered.current = askId;
      // As upstream's: beside the list or in its place, the next row takes the answered one's.
      if (selection.selectedNow.current === askId) {
        selection.select(selection.nextAfterSelected());
      }
    },
    onRowWrite: mark,
  };
}
