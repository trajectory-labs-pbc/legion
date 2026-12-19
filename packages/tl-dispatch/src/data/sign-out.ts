import { useQueryClient } from "@tanstack/react-query";
import { api, isNoIdentity } from "@/upstream/api";
import type { UnsentChange } from "@/upstream/data-hooks";
import { useKeyedWrite, useRefusalOfSubject, writesOf } from "@/upstream/writes";
import { forgetReads, resetSession } from "./session";
import { signIns, unsentChanges } from "./sign-ins";

export interface SignOutWrite {
  send: () => void;
  pending: boolean;
  error: Error | null;
  clearError: () => void;
  unsentHere: () => UnsentChange[];
}

export function useSignOutWrite(login: string): SignOutWrite {
  const queryClient = useQueryClient();
  const write = useKeyedWrite({
    endsWithSession: true,
    inline: true,
    keyed: false,
    label: (_signingOut: string) => "Sign out",
    onError: (_error, signingOut) => signIns.stillSignedIn(signingOut),
    onSuccess: (_answer, signingOut) => {
      resetSession(queryClient);
      forgetReads(queryClient);
      writesOf(queryClient).signedOut(signingOut);
      signIns.signedOut(signingOut);
    },
    method: "POST",
    write: () =>
      api
        .logout()
        .catch((error: unknown) =>
          isNoIdentity(error) ? { ok: true as const } : Promise.reject(error)
        ),
  });
  const refused = useRefusalOfSubject(write, (signingOut) => signingOut === login);
  return {
    send: () => {
      signIns.signingOut(login);
      write.mutate(login);
    },
    pending: write.isPending,
    error: refused ? write.error : null,
    clearError: write.reset,
    unsentHere: () => unsentChanges(writesOf(queryClient).rows(), login),
  };
}
