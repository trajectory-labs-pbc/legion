import {
  type InferDataFromTag,
  type QueryClient,
  type QueryKey,
  useQueryClient,
} from "@tanstack/react-query";

import { ApiError, replaceQueryData } from "@/upstream/api";
import {
  isConflict,
  type KeyedWriteOptions,
  SendStoppedError,
  stoppedNote,
  useKeyedWrite,
} from "@/upstream/writes";
import type { WriteFailureText } from "./write-failure-note";

export interface Patch {
  readonly key: QueryKey;
  readonly apply: (client: QueryClient) => void;
}

export function patch<TKey extends QueryKey>(
  key: TKey,
  update: (
    current: InferDataFromTag<unknown, TKey> | undefined
  ) => InferDataFromTag<unknown, TKey> | undefined
): Patch {
  return { key, apply: (client) => void replaceQueryData(client, key, update) };
}

type Patched = readonly {
  readonly key: QueryKey;
  readonly created: boolean;
  readonly written: unknown;
}[];

export type WriteOptions<TData, TVariables> = KeyedWriteOptions<TData, TVariables, Patched> & {
  readonly inline: boolean | ((variables: TVariables) => boolean);
  readonly optimistic?: (variables: TVariables) => readonly Patch[];
  readonly text: (variables: TVariables) => Omit<WriteFailureText, "anew">;
  readonly onMutate?: never;
  readonly onError?: never;
  readonly holds?: never;
};

export interface WriteToast {
  readonly text: string;
  readonly retry: (() => void) | undefined;
}

export interface RecordWrite<TVariables> {
  readonly run: (variables: TVariables) => void;
  /** Out, late ones included: upstream's store keeps trying a write with no verdict. */
  readonly pending: boolean;
  readonly refusal: Error | undefined;
  readonly unconfirmed: SendStoppedError | undefined;
  readonly failure: WriteToast | undefined;
}

function curable(error: Error): boolean {
  const final = error instanceof ApiError && (error.status === 403 || error.status === 404);
  return !final && !isConflict(error);
}

/**
 * The patches cancel their keys' reads in flight and stand in while the write is out; reads asked
 * meanwhile wait (upstream's `holdBackReads`). Once it ends either way its keys are read again,
 * which puts the server's state back after a failure without undoing another write of the same
 * key; a key that held nothing before a failed press holds nothing again, unless a newer press
 * wrote it since.
 */
export function useWrite<TData, TVariables = void>(
  options: WriteOptions<TData, TVariables>
): RecordWrite<TVariables> {
  const client = useQueryClient();
  const { onSettled, optimistic, text } = options;
  const keysOf = (variables: TVariables) => (optimistic?.(variables) ?? []).map((each) => each.key);
  const write = useKeyedWrite<TData, TVariables, Patched>({
    ...options,
    ...(optimistic === undefined
      ? {}
      : {
          holds: (variables: TVariables) => ({ keys: keysOf(variables) }),
          onMutate: (variables: TVariables) =>
            optimistic(variables).map((each) => {
              const created = client.getQueryData(each.key) === undefined;
              each.apply(client);
              return { key: each.key, created, written: client.getQueryData(each.key) };
            }),
        }),
    onSettled: (data, error, variables, result, context) => {
      // After a failure a key no view reads is read again too, so none keeps the refused value.
      const refetchType = error === null ? "active" : "all";
      for (const { key: queryKey, created, written } of result ?? []) {
        // A key the press gave its first value holds none again, unless a newer press wrote it.
        const own = created && client.getQueryData(queryKey) === written;
        void (error !== null && own
          ? client.resetQueries({ exact: true, queryKey })
          : client.invalidateQueries({ exact: true, queryKey, refetchType }));
      }
      return onSettled?.(data, error, variables, result, context);
    },
  });
  const { error } = write;
  const failure = (variables: TVariables, failed: Error): WriteToast => {
    const { what, refused } = text(variables);
    return {
      text: stoppedNote(write, what, "made") ?? refused(failed),
      retry: curable(failed) ? write.retry : undefined,
    };
  };
  return {
    run: write.mutate,
    pending: write.isPending,
    refusal: error === null || error instanceof SendStoppedError ? undefined : error,
    unconfirmed: error instanceof SendStoppedError ? error : undefined,
    failure: write.isError ? failure(write.variables, write.error) : undefined,
  };
}
