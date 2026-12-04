import type { MyReplyRow } from "@/upstream/contract";
import {
  type InboxListRow,
  rowId,
  SNOOZE_PRESETS,
  type SnoozePreset,
  useInboxSelection,
} from "@/upstream/logic/inbox";
import { useBulkUndo } from "./bulk-undo";
import { ofCount, pressEnd, usePresses } from "./presses";
import { MARK_READ_METHOD, type RowWriteEnd, useMarkReadWrite } from "./row-writes";

/** The bulk Snooze picker's choices: upstream's presets, in upstream's order (INB-100). */
export const BULK_SNOOZE_CHOICES: readonly SnoozePreset[] = SNOOZE_PRESETS;

/** The selection of the Inbox's list and the bar's actions on it (R6). */
export interface InboxBulk {
  isMarked: (id: string) => boolean;
  /** Whether the bar shows: a mark on a drawn row, a bulk snooze out, or its refusal standing
   *  (INB-99, INB-106). */
  barShown: boolean;
  /** The selected rows the view draws, or every row the narrowing matches after Select all.
   *  While it is above 0, each row shows its selection box (LR6), and the row keys act on the
   *  selected rows (R6). */
  count: number;
  /** What the bar says beside the count: the bulk snooze's refusal, or that one is out. */
  message: string | undefined;
  /** How many selected rows each action applies to. */
  asks: number;
  threads: number;
  unread: number;
  /** Marks or unmarks a row; `on` marks it only, as an extend does. */
  toggle: (id: string, on?: boolean) => void;
  selectAll: () => void;
  /** Whether Select all has rows to select, and has not selected them already. */
  canSelectAll: boolean;
  clear: () => void;
  /** Whether a bulk snooze is out; the picker's presets are then off (INB-100). */
  snoozing: boolean;
  /** Snoozes the selected asks until the choice's moment. */
  snooze: (choice: SnoozePreset) => void;
  dismiss: () => void;
  markRead: () => void;
  /** The line above the list: the last bulk dismiss's refusal, until the next press (R14). */
  dismissRefusal: string | undefined;
}

/**
 * The Inbox's selection, over upstream's `useInboxSelection` unchanged: its marks, Select all and
 * its Snooze and Dismiss, which act on the rows the view draws, or on every row the narrowing
 * matches after Select all. Mark read sends the read write of `u` for each selected unread thread,
 * and `onEnd` hears one end for the whole press: a refusal, else a write the reader stopped, whose
 * Retry or Try again sends only the threads that failed. A bulk dismiss or snooze that Dispatch
 * takes for any row ends in one toast with its count and Undo (R14), which `useBulkUndo` sends and
 * which does not mark the rows again. As the row writes do, `onLive` hears each dismissed row go
 * out and end, and `onSnoozeLive` each snoozed ask, so the selection reads the move as the
 * reader's own.
 */
export function useInboxBulk({
  rows,
  candidates,
  drawnIds,
  onEnd,
  onLive,
  onSnoozeLive,
}: {
  /** The rows the narrowing matches, in the list's order. */
  rows: readonly InboxListRow[];
  /** Every row the reads answered, against which a mark whose row left drops out (INB-98). */
  candidates: readonly InboxListRow[];
  /** The rows the view draws, by id: not a folded group's, nor those behind Show more. */
  drawnIds: ReadonlySet<string>;
  onEnd: (end: RowWriteEnd) => void;
  onLive: (id: string, live: boolean) => void;
  onSnoozeLive: (askId: string, live: boolean) => void;
}): InboxBulk {
  const byId = new Map(rows.map((row) => [rowId(row), row]));
  const undo = useBulkUndo({ onEnd, onSnoozeLive });
  const selection = useInboxSelection({
    // The Dismissed view, the one list that names its narrowing, is not drawn yet.
    asOf: undefined,
    candidates,
    drawnIds,
    filters: {},
    rows: byId,
    showDismissed: false,
    onSettled: (ids) => {
      for (const id of ids) onLive(id, false);
    },
    // The rows that Dispatch took, by its answer, else the rows the press named.
    onSucceeded: (input, answer) => {
      if (input.restore === true || !("rows" in input)) return;
      const count = answer?.dismissed ?? input.rows.length;
      if (count === 0) return;
      onEnd({ kind: "done", write: "dismiss", count, undo: () => undo.restoreRows(input.rows) });
    },
  });
  const selected = selection.allRows
    ? rows
    : [...selection.marked].flatMap((id) => {
        const row = drawnIds.has(id) ? byId.get(id) : undefined;
        return row === undefined ? [] : [row];
      });
  const unread = selected.flatMap((row) =>
    row.kind === "thread" && row.thread.unread ? [row.thread] : []
  );

  // Each write is known by the copy of its thread it sent, so a thread in two presses at once
  // ends both. Marking read again is harmless, so Retry sends each as a new write.
  const reads = usePresses<MyReplyRow, MyReplyRow>((ended) => {
    const threads = ofCount(ended.failed.length, ended.of, "thread");
    onEnd(
      pressEnd(
        ended,
        {
          refused: `Couldn't mark ${threads} read`,
          unconfirmed: `the read marks of ${threads}`,
          method: () => MARK_READ_METHOD,
        },
        () => sendRead(ended.failed)
      )
    );
  });
  const readWrite = useMarkReadWrite({
    onSucceeded: (pressed) => reads.end(pressed),
    onFailed: (pressed, error) => reads.end(pressed, error),
  });
  const sendRead = (threads: readonly MyReplyRow[]) => {
    const sent = threads.map((thread) => ({ ...thread }));
    reads.start(sent.map((copy) => [copy, copy]));
    for (const copy of sent) readWrite.mutate(copy);
  };

  const snoozing = selection.snoozing !== 0;
  return {
    isMarked: (id) => selection.marked.has(id),
    barShown: selection.barShown,
    count: selected.length,
    message: selection.snoozeRefusal ?? (snoozing ? `Snoozing ${selection.snoozing}…` : undefined),
    asks: selection.selectedAsks.length,
    threads: selection.selectedThreads.length,
    unread: unread.length,
    toggle: (id, on) => {
      if (on === undefined || on !== selection.marked.has(id)) selection.onMark(id);
    },
    selectAll: selection.selectAll,
    canSelectAll: !selection.allRows && rows.length > 0,
    clear: selection.clearSelection,
    snoozing,
    snooze: (choice) => {
      const until = choice.until(new Date());
      const asks = selection.selectedAsks;
      // The moment each ask was snoozed until, read before the press moves it.
      const before = new Map(asks.map((id) => [id, snoozedUntil(byId.get(id))]));
      for (const id of asks) onSnoozeLive(id, true);
      void selection
        .snoozePick(until)
        .then(({ ids, failed }) => {
          const refused = new Set(failed.map(({ askId }) => askId));
          const taken = ids.filter((id) => !refused.has(id));
          if (taken.length === 0) return;
          onEnd({
            kind: "done",
            write: "snooze",
            count: taken.length,
            undo: () =>
              undo.restoreSnoozes(taken.map((askId) => ({ askId, until: before.get(askId) }))),
          });
        })
        .finally(() => {
          for (const id of asks) onSnoozeLive(id, false);
        });
    },
    dismiss: () => {
      for (const { id } of selection.selectedThreads) onLive(id, true);
      selection.dismissPick();
    },
    markRead: () => sendRead(unread),
    dismissRefusal: selection.dismissWrite.refusal,
  };
}

/** The moment an ask row is snoozed until, if any. */
function snoozedUntil(row: InboxListRow | undefined): string | null | undefined {
  return row?.kind === "ask" ? row.ask.snoozed_until : undefined;
}
