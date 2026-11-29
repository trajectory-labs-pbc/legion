import {
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { WriteBounds } from "@/upstream/api";
import { useKeyedWrite, useRefusalOfSubject, useSubmitGuard } from "@/upstream/writes";

export { refusedNote } from "@/upstream/writes";

/** The one revoke a revocable list has out at a time. */
export interface Revoke<Row> {
  /** Revokes the row, unless a revoke is out already. */
  send: (row: Row) => void;
  /** The row whose revoke is out. */
  pending: Row | undefined;
  /** The row whose revoke failed, while it is still listed. */
  refused: Row | undefined;
  /** Why that revoke failed. */
  error: unknown;
}

export interface Revocable<Row> {
  read: UseQueryResult<readonly Row[]>;
  revoke: Revoke<Row>;
}

/** A list whose rows revoke one at a time with a `POST`, as upstream's revocable list does: a
 *  double press sends one revoke, a revoke refreshes the list and the reads `also` names, and a
 *  refusal goes once its row leaves the list. `heading` names the write, `<heading>: revoke <key>`. */
export function useRevocable<Data, Row, Key extends QueryKey>({
  heading,
  query,
  rows,
  rowKey,
  revoke,
  also = [],
}: {
  heading: string;
  query: UseQueryOptions<Data, Error, Data, Key>;
  rows: (data: Data) => readonly Row[];
  rowKey: (row: Row) => string;
  revoke: (row: Row, bounds: WriteBounds) => Promise<void>;
  also?: readonly QueryKey[];
}): Revocable<Row> {
  const queryClient = useQueryClient();
  const read = useQuery<Data, Error, readonly Row[], Key>({ ...query, select: rows });
  const submitGuard = useSubmitGuard();
  const mutation = useKeyedWrite({
    inline: true,
    label: (row: Row) => `${heading}: revoke ${rowKey(row)}`,
    method: "POST",
    onSettled: () => submitGuard.release(),
    onSuccess: () => {
      for (const queryKey of [query.queryKey, ...also]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    write: revoke,
  });
  const listed = (row: Row) => read.data?.some((other) => rowKey(other) === rowKey(row)) === true;
  const refused = useRefusalOfSubject(mutation, listed);
  return {
    read,
    revoke: {
      send: (row) => submitGuard.guard(() => mutation.mutate(row)),
      pending: mutation.isPending ? mutation.variables : undefined,
      refused: refused ? mutation.variables : undefined,
      error: mutation.error,
    },
  };
}
