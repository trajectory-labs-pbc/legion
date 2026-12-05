import {
  type InboxDismissRow,
  isSnoozed,
  useAskSnooze,
  useInboxDismiss,
} from "@/upstream/logic/inbox";
import { ofCount, pressEnd, usePresses } from "./presses";
import { dismissFailure, type RowWriteEnd } from "./row-writes";

/** An ask a bulk snooze took, and the moment it was snoozed until before that snooze. */
export interface SnoozedBefore {
  readonly askId: string;
  readonly until: string | null;
}

/** The Undo of a bulk write: the rows a bulk dismiss took back to the Inbox, or each ask a bulk
 *  snooze took back to its earlier moment. */
export interface BulkUndo {
  restoreRows: (rows: readonly InboxDismissRow[]) => void;
  restoreSnoozes: (asks: readonly SnoozedBefore[]) => void;
}

/** One write of a snooze's Undo: its ask, and the moment it sent, null for an un-snooze. */
interface SnoozeBack {
  readonly ask: SnoozedBefore;
  readonly sent: string | null;
}

/** A snooze write's key: its ask and what it sends, which upstream's one-ask snooze reports. */
const keyOf = (askId: string, sent: string | null) => JSON.stringify([askId, sent]);

/**
 * The writes of a bulk write's Undo, which upstream has none of. The rows a bulk dismiss took come
 * back in one restore, the write of upstream's Move to Inbox. Each ask a bulk snooze took is
 * snoozed again until its earlier moment while that is still to come, else un-snoozed, each a
 * write of its own. All go out when Undo is pressed, before any snooze the reader makes after
 * it. Upstream's one-ask snooze puts the whole Inbox back as it found it when Dispatch refuses
 * it, so a refused write can show the other asks where they were until the Inbox is read again.
 * A success shows nothing; a failure shows one toast for the press through `onEnd`, whose
 * Retry decides each failed ask's write again. `onSnoozeLive` hears each ask's write go out and
 * end, as the bulk snooze's.
 */
export function useBulkUndo({
  onEnd,
  onSnoozeLive,
}: {
  onEnd: (end: RowWriteEnd) => void;
  onSnoozeLive: (askId: string, live: boolean) => void;
}): BulkUndo {
  const restoreWrite = useInboxDismiss({
    onFailed: (input, error) => onEnd(dismissFailure(restoreWrite, input, error)),
  });
  const snoozes = usePresses<string, SnoozeBack>((ended) => {
    const asks = ofCount(ended.failed.length, ended.of, "ask");
    onEnd(
      pressEnd(
        ended,
        {
          refused: `Couldn't undo the snooze of ${asks}`,
          unconfirmed: `the Undo of the snooze of ${asks}`,
          method: ({ sent }) => (sent === null ? "DELETE" : "PUT"),
        },
        () => send(ended.failed.map(({ ask }) => ask))
      )
    );
  });
  const snoozeWrite = useAskSnooze("", {
    onSucceeded: ({ askId, until }) => {
      onSnoozeLive(askId, false);
      snoozes.end(keyOf(askId, until));
    },
    onFailed: ({ askId, until }, error) => {
      onSnoozeLive(askId, false);
      snoozes.end(keyOf(askId, until), error);
    },
  });
  const send = (asks: readonly SnoozedBefore[]) => {
    const now = Date.now();
    const writes = asks.map(
      (ask): SnoozeBack => ({
        ask,
        sent: ask.until !== null && isSnoozed({ snoozed_until: ask.until }, now) ? ask.until : null,
      })
    );
    snoozes.start(writes.map((write) => [keyOf(write.ask.askId, write.sent), write]));
    for (const { ask, sent } of writes) {
      onSnoozeLive(ask.askId, true);
      snoozeWrite.submit(sent, ask.askId);
    }
  };
  return {
    restoreRows: (rows) => restoreWrite.submit({ restore: true, rows: [...rows] }),
    restoreSnoozes: send,
  };
}
