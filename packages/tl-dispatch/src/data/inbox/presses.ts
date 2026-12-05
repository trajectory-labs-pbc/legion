import { useRef } from "react";

import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import type { RowWriteEnd } from "./row-writes";

/** The HTTP method a stopped write's note names. */
type WriteMethod = Extract<Parameters<typeof stoppedWriteNote>[2], { method: unknown }>["method"];

/** How a press of several writes ended once its last write ended with failures: what the failed
 *  writes sent, of how many, the first refusal's reason, and the first write the reader stopped. */
export interface PressFailures<T> {
  readonly failed: readonly T[];
  readonly of: number;
  readonly refusal: string | undefined;
  readonly stopped: { readonly error: SendStoppedError; readonly sent: T } | undefined;
}

interface Press<T> {
  left: number;
  of: number;
  failed: T[];
  refusal: string | undefined;
  stopped: { error: SendStoppedError; sent: T } | undefined;
}

/**
 * Counts the ends of each press of several writes, such as a bulk Mark read, so one toast reports
 * the press. Each write is known by its key; the ends of writes out under one key at once are
 * taken first in, first out. `onFailures` hears a press once, when its last write ends and any
 * of them failed.
 */
export function usePresses<K, T>(onFailures: (ended: PressFailures<T>) => void) {
  const writes = useRef(new Map<K, { press: Press<T>; sent: T }[]>());
  return {
    /** Starts a press over these writes, each by its key and what it sends. */
    start: (sends: readonly (readonly [K, T])[]) => {
      const press: Press<T> = {
        left: sends.length,
        of: sends.length,
        failed: [],
        refusal: undefined,
        stopped: undefined,
      };
      for (const [key, sent] of sends) {
        writes.current.set(key, [...(writes.current.get(key) ?? []), { press, sent }]);
      }
    },
    /** One write's end, with its error when it failed. */
    end: (key: K, error?: Error) => {
      const [write, ...rest] = writes.current.get(key) ?? [];
      if (write === undefined) return;
      if (rest.length === 0) writes.current.delete(key);
      else writes.current.set(key, rest);
      const { press, sent } = write;
      press.left -= 1;
      if (error instanceof SendStoppedError) press.stopped ??= { error, sent };
      else if (error !== undefined) press.refusal ??= error.message;
      if (error !== undefined) press.failed.push(sent);
      if (press.left === 0 && press.failed.length > 0) onFailures(press);
    },
  };
}

/** "1 of 2 threads". */
export function ofCount(failed: number, of: number, noun: string): string {
  return `${failed} of ${of} ${of === 1 ? noun : `${noun}s`}`;
}

/** A press's toast (R14): a refusal when Dispatch refused any write, else a write the reader
 *  stopped. Either sends the failed writes again as new writes, which are harmless to repeat. */
export function pressEnd<T>(
  { refusal, stopped }: PressFailures<T>,
  words: { refused: string; unconfirmed: string; method: (sent: T) => WriteMethod },
  again: () => void
): RowWriteEnd {
  if (refusal === undefined && stopped !== undefined) {
    return {
      kind: "unconfirmed",
      note: stoppedWriteNote(words.unconfirmed, "saved", {
        method: words.method(stopped.sent),
        stopped: stopped.error,
      }),
      tryAgain: again,
    };
  }
  return { kind: "refused", line: words.refused, rest: refusal, retry: again };
}
