import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/upstream/api";
import type { LauncherCredentialResp } from "@/upstream/contract";
import { credentialGrantsQuery, machineLoginsQuery } from "@/upstream/queries";
import { useKeyedWrite, useRefusalOfSubject, useSubmitGuard } from "@/upstream/writes";

export interface Revoke {
  send: (login: LauncherCredentialResp) => void;
  pending: LauncherCredentialResp | undefined;
  refused: LauncherCredentialResp | undefined;
  error: unknown;
}

export const isListed = (
  listed: readonly LauncherCredentialResp[] | undefined,
  login: LauncherCredentialResp
) => listed?.some((other) => other.credential_id === login.credential_id) === true;

export function useRevoke(listed: readonly LauncherCredentialResp[] | undefined): Revoke {
  const queryClient = useQueryClient();
  const submitGuard = useSubmitGuard();
  const mutation = useKeyedWrite({
    method: "POST",
    inline: true,
    label: (login: LauncherCredentialResp) => `Machine logins: revoke ${login.credential_id}`,
    onSettled: () => submitGuard.release(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: machineLoginsQuery().queryKey });
      void queryClient.invalidateQueries({ queryKey: credentialGrantsQuery().queryKey });
    },
    write: (login, bounds) => api.revokeMachineLogin(login.credential_id, bounds),
  });
  const refused = useRefusalOfSubject(mutation, (login) => isListed(listed, login));
  return {
    send: (login) => {
      submitGuard.guard(() => mutation.mutate(login));
    },
    pending: mutation.isPending ? mutation.variables : undefined,
    refused: refused ? mutation.variables : undefined,
    error: mutation.error,
  };
}
