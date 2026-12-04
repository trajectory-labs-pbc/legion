import {
  type AskSnoozePress,
  type InboxDismissRow,
  useAskSnooze,
  useInboxDismiss,
} from "@/upstream/logic/inbox";
import { ofCount, pressEnd, usePresses } from "./presses";
import { dismissFailure, type RowWriteEnd } from "./row-writes";

/** An ask a bulk snooze took, and the moment it was snoozed until before that snooze. */
export interface SnoozedBefore {
  readonly askId: string;
  readonly until: string | null | undefined;
}

/** The Undo of a bulk write: the rows a bulk dismiss took back to the Inbox, or each ask a bulk
 *  snooze took back to its earlier moment. */
export interface BulkUndo {
  restoreRows: (rows: readonly InboxDismissRow[]) => void;
  restoreSnoozes: (asks: readonly SnoozedBefore[]) => void;
}

/**
 * The writes of a bulk write's Undo, which upstream has none of. The rows a bulk dismiss took come
 * back in one restore, the write of upstream's Move to Inbox. Each ask a bulk snooze took is
 * snoozed again until its earlier moment while that is still to come, else un-snoozed, each a
 * write of its own. A success shows nothing; a failure shows one toast for the press through
 * `onEnd`, whose Retry sends only the writes that failed. `onSnoozeLive` hears each ask's write
 * go out and end, as the bulk snooze's.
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
  const snoozes = usePresses<string, AskSnoozePress>((ended) => {
    const asks = ofCount(ended.failed.length, ended.of, "ask");
    onEnd(
      pressEnd(
        ended,
        {
          refused: `Couldn't undo the snooze of ${asks}`,
          unconfirmed: `the Undo of the snooze of ${asks}`,
          method: ({ until }) => (until === null ? "DELETE" : "PUT"),
        },
        () => send(ended.failed)
      )
    );
  });
  const snoozeWrite = useAskSnooze("", {
    onSucceeded: ({ askId }) => {
      onSnoozeLive(askId, false);
      snoozes.end(askId);
    },
    onFailed: ({ askId }, error) => {
      onSnoozeLive(askId, false);
      snoozes.end(askId, error);
    },
  });
  const send = (presses: readonly AskSnoozePress[]) => {
    snoozes.start(presses.map((press) => [press.askId, press]));
    for (const { askId, until } of presses) {
      onSnoozeLive(askId, true);
      snoozeWrite.submit(until, askId);
    }
  };
  return {
    restoreRows: (rows) => restoreWrite.submit({ restore: true, rows: [...rows] }),
    restoreSnoozes: (asks) => {
      const now = Date.now();
      send(
        asks.map(({ askId, until }) => ({
          askId,
          until: typeof until === "string" && Date.parse(until) > now ? until : null,
        }))
      );
    },
  };
}
