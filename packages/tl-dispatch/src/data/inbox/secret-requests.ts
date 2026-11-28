import type { CredentialPendingRow } from "@/upstream/contract";
import { useAgentText } from "@/upstream/data-hooks";
import { awaitsDecision, brokerPage } from "@/upstream/logic/credentials";
import type { Read } from "../read";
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
}

const NO_REQUESTS: readonly CredentialPendingRow[] = [];

/** The credential requests waiting on the reader, newest first; none with no secrets broker. */
export function useSecretRequests(): Read<readonly SecretRequest[]> {
  const read = useCredentialRequests();
  const agentText = useAgentText();
  if (read.state !== "ready") return read;
  const rows = read.data?.pending ?? NO_REQUESTS;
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
      };
    })
    .sort((a, b) => b.at.getTime() - a.at.getTime());
  return { state: "ready", data, refreshError: read.refreshError };
}
