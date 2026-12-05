import { useRef } from "react";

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

/** One write of a snooze's Undo: its ask, and what it sent once it went out. */
interface SnoozeBack {
  readonly ask: SnoozedBefore;
  sent?: string | null;
}

/**
 * The writes of a bulk write's Undo, which upstream has none of. The rows a bulk dismiss took come
 * back in one restore, the write of upstream's Move to Inbox. Each ask a bulk snooze took is
 * snoozed again until its earlier moment while that is still to come when its write goes out,
 * else un-snoozed. Those writes go out one at a time, because upstream's one-ask snooze puts the
 * whole Inbox back as it found it when Dispatch refuses it. A success shows nothing; a failure
 * shows one toast for the press through `onEnd`, whose Retry sends only the writes that failed.
 * `onSnoozeLive` hears each ask's write go out and end, as the bulk snooze's.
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
  const snoozes = usePresses<SnoozeBack, SnoozeBack>((ended) => {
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
  // The writes still to end, in order; the first is out.
  const queue = useRef<SnoozeBack[]>([]);
  const next = () => {
    const write = queue.current[0];
    if (write === undefined) return;
    const { askId, until } = write.ask;
    write.sent = until !== null && isSnoozed({ snoozed_until: until }) ? until : null;
    onSnoozeLive(askId, true);
    snoozeWrite.submit(write.sent, askId);
  };
  const ended = (error?: Error) => {
    const write = queue.current.shift();
    if (write === undefined) return;
    onSnoozeLive(write.ask.askId, false);
    snoozes.end(write, error);
    next();
  };
  const snoozeWrite = useAskSnooze("", {
    onSucceeded: () => ended(),
    onFailed: (_, error) => ended(error),
  });
  const send = (asks: readonly SnoozedBefore[]) => {
    const writes = asks.map((ask): SnoozeBack => ({ ask }));
    snoozes.start(writes.map((write) => [write, write]));
    const idle = queue.current.length === 0;
    queue.current.push(...writes);
    if (idle) next();
  };
  return {
    restoreRows: (rows) => restoreWrite.submit({ restore: true, rows: [...rows] }),
    restoreSnoozes: send,
  };
}
