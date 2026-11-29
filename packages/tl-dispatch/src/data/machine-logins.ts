import { api } from "@/upstream/api";
import type { LauncherCredentialResp } from "@/upstream/contract";
import { credentialGrantsQuery, machineLoginsQuery } from "@/upstream/queries";
import { type Revocable, useRevocable } from "./revocable";

export type { LauncherCredentialResp } from "@/upstream/contract";
export { machineName } from "@/upstream/logic/machine-login";

/** The viewer's machine logins that can still reach a secret, each revocable by its credential;
 *  a revoke refreshes the live grants too, which the login's sessions held. */
export function useMachineLogins(): Revocable<LauncherCredentialResp> {
  return useRevocable({
    heading: "Machine logins",
    query: machineLoginsQuery(),
    rows: (data) => data.credentials ?? [],
    rowKey: (login) => login.credential_id,
    revoke: (login, bounds) => api.revokeMachineLogin(login.credential_id, bounds),
    also: [credentialGrantsQuery().queryKey],
  });
}
