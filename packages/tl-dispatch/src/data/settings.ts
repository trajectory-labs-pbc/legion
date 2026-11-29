import {
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, type WriteBounds } from "@/upstream/api";
import type { ApproverGrantResp, PersonSignInResp } from "@/upstream/contract";
import { credentialGrantsQuery, credentialPendingQuery, signInsQuery } from "@/upstream/queries";
import { useKeyedWrite, useRefusalOfSubject, useSubmitGuard } from "@/upstream/writes";

export type { ApproverGrantResp, PersonSignInResp } from "@/upstream/contract";
export { shortThumbprint } from "@/upstream/logic/credentials";
export { refusedNote } from "@/upstream/writes";

/** Whether Settings lists the grants and sign-ins: once the broker's pending read answers, unless
 *  it answers `null`, a Dispatch with no secrets broker. A failed read still lists them. */
export function useHasBroker(): boolean {
  const pending = useQuery(credentialPendingQuery());
  return !pending.isPending && pending.data !== null;
}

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
 *  double press sends one revoke, a revoke refreshes the list, and a refusal goes once its row
 *  leaves the list. `heading` names the write, `<heading>: revoke <key>`. */
function useRevocable<Data, Row, Key extends QueryKey>({
  heading,
  query,
  rows,
  rowKey,
  revoke,
}: {
  heading: string;
  query: UseQueryOptions<Data, Error, Data, Key>;
  rows: (data: Data) => readonly Row[];
  rowKey: (row: Row) => string;
  revoke: (row: Row, bounds: WriteBounds) => Promise<void>;
}): Revocable<Row> {
  const queryClient = useQueryClient();
  const read = useQuery<Data, Error, readonly Row[], Key>({ ...query, select: rows });
  const submitGuard = useSubmitGuard();
  const mutation = useKeyedWrite({
    inline: true,
    label: (row: Row) => `${heading}: revoke ${rowKey(row)}`,
    method: "POST",
    onSettled: () => submitGuard.release(),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: query.queryKey }),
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

/** The viewer's live credential grants, each revocable by its grant id. */
export function useGrants(): Revocable<ApproverGrantResp> {
  return useRevocable({
    heading: "Live grants",
    query: credentialGrantsQuery(),
    rows: (data) => data.grants ?? [],
    rowKey: (grant) => grant.grant_id,
    revoke: (grant, bounds) => api.revokeCredentialGrant(grant.grant_id, bounds),
  });
}

/** The viewer's own sign-ins on their machines, each revocable by its sign-in id. */
export function useSignIns(): Revocable<PersonSignInResp> {
  return useRevocable({
    heading: "Sign-ins",
    query: signInsQuery(),
    rows: (data) => data.signins ?? [],
    rowKey: (signIn) => signIn.signin_id,
    revoke: (signIn, bounds) => api.revokeSignIn(signIn.signin_id, bounds),
  });
}
