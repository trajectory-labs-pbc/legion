import { useQuery } from "@tanstack/react-query";
import { api } from "@/upstream/api";
import type { ApproverGrantResp, PersonSignInResp } from "@/upstream/contract";
import { credentialGrantsQuery, credentialPendingQuery, signInsQuery } from "@/upstream/queries";
import { type Revocable, useRevocable } from "./revocable";

export type { ApproverGrantResp, PersonSignInResp } from "@/upstream/contract";
export { shortThumbprint } from "@/upstream/logic/credentials";
export { type Revocable, type Revoke, refusedNote } from "./revocable";

/** Whether Settings lists the grants and sign-ins: once the broker's pending read answers, unless
 *  it answers `null`, a Dispatch with no secrets broker. A failed read still lists them. */
export function useHasBroker(): boolean {
  const pending = useQuery(credentialPendingQuery());
  return !pending.isPending && pending.data !== null;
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
