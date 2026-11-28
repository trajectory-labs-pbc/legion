import { useQuery, useQueryClient } from "@tanstack/react-query";

import { api, apiErrorMessage } from "@/upstream/api";
import type { CredentialPendingRow } from "@/upstream/contract";
import { useAgentText } from "@/upstream/data-hooks";
import { awaitsDecision, brokerPage } from "@/upstream/logic/credentials";
import { credentialCapabilitiesQuery, credentialPendingQuery } from "@/upstream/queries";
import type { Read } from "../read";
import { type RecordWrite, useWrite } from "../write";
import { useCredentialRequests } from "./reads";

/** A credential request as the Inbox lists it. */
export interface SecretRequest {
  id: string;
  /** A machine login is decided on the machine login page, a secret on the broker's page. */
  machine: boolean;
  /** What it names: the secrets, or the machine. */
  name: string;
  /** The agent that asked, by name; none for a request no session names. */
  agent: string | undefined;
  at: Date;
  expired: boolean;
  /** The broker's page for a secret request, when the broker names one. */
  page: string | null;
  /** A machine login is entered on the code page, while this Dispatch serves one. */
  codePage: boolean;
}

const NO_REQUESTS: readonly CredentialPendingRow[] = [];

/** The credential requests waiting on the reader, newest first; none with no secrets broker. */
export function useSecretRequests(): Read<readonly SecretRequest[]> {
  const read = useCredentialRequests();
  const agentText = useAgentText();
  const rows = read.state === "ready" ? (read.data?.pending ?? NO_REQUESTS) : NO_REQUESTS;
  // Whether this Dispatch serves the code page, asked only once a machine login waits.
  const capabilities = useQuery({
    ...credentialCapabilitiesQuery(),
    enabled: rows.some((row) => row.kind === "launcher_credential"),
  });
  const codePage = capabilities.data?.machine_code_page === true;
  if (read.state !== "ready") return read;
  const data = rows
    .map((row): SecretRequest => {
      const session = row.session.request ?? row.session.enrollment;
      const machine = row.kind === "launcher_credential";
      return {
        id: row.record_id,
        machine,
        name: (row.identifiers ?? []).join(", ") || (machine ? "Machine login" : "Secret"),
        agent: session === null ? undefined : agentText.sessionText(session, undefined),
        at: new Date(row.requested_at),
        expired: !awaitsDecision(row),
        page: machine ? null : brokerPage(row.approve_url),
        codePage: machine && codePage,
      };
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  return { state: "ready", data, refreshError: read.refreshError };
}

/** One dismissal: the request, and the name the Writes indicator and a Retry show it by. */
interface Dismissal {
  readonly id: string;
  readonly label: string;
}

/** Dismisses an expired request for good; the list is read again whether it lands or not. */
export function useDismissSecretRequest(): RecordWrite<Dismissal> {
  const client = useQueryClient();
  return useWrite({
    inline: true,
    label: (press: Dismissal) => press.label,
    method: "POST",
    write: (press, bounds) => api.dismissCredentialRequest(press.id, bounds),
    onSettled: () => client.invalidateQueries({ queryKey: credentialPendingQuery().queryKey }),
    text: () => ({
      what: "the dismissal of this request",
      refused: (error) => apiErrorMessage(error, "Could not dismiss this request."),
    }),
  });
}
