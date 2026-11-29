import { useMemo } from "react";

import type { LauncherCredentialResp } from "@/upstream/contract";
import { AGENT_GROUPS, type AgentGroup } from "@/upstream/logic/agents";
import { machineName } from "@/upstream/logic/machine-login";
import {
  type MachineDrawingAge,
  type MachineGrouping,
  machineDrawingAge,
  machineGrouping,
  machineList,
  sessionCountSentence,
} from "@/upstream/logic/machines";
import { agentsQuery, machineLoginsQuery } from "@/upstream/queries";

import { type AgentGroupRows, type AgentRowFacts, useAgentsList } from "./agents";
import { type Read, useRead } from "./read";

// What a machine's page draws its tmux servers and windows from, and the `?window=` value.
export {
  chosenWindowId,
  type MachinePane,
  type MachineTmuxServer,
  type MachineWindow,
  parseTmuxLayout,
  serverKey,
  type TmuxLayout,
  type TmuxLayoutPane,
  windowChoice,
} from "@/upstream/logic/machines";

/** One machine as its row on the Machines page draws it. */
export interface MachineRowFacts {
  /** The name its sessions report, which keys its page. */
  readonly host: string;
  readonly sessions: number;
  /** How many of those sessions are in a tmux pane. */
  readonly inTmux: number;
  /** Upstream's one sentence of the two counts. */
  readonly counts: string;
  /** The state of its most pressing session, as the Agents page groups a session. */
  readonly group: AgentGroup;
  /** What its sessions owe the reader: open questions and unread replies. */
  readonly needsYou: number;
  /** Its sessions' newest activity. */
  readonly lastActivity: Date;
}

/** One machine as its page draws it. */
export interface MachineFacts {
  readonly grouping: MachineGrouping;
  /** How old the drawing's oldest report is, by this render's clock; none with no drawing. */
  readonly age: MachineDrawingAge | undefined;
  /** Its sessions as the Agents page draws them, in its groups' order. */
  readonly sessions: readonly AgentRowFacts[];
  /** The same rows by session id, for the pane each sits in. */
  readonly byId: ReadonlyMap<string, AgentRowFacts>;
}

/** One machine login of a machine, as its page lists it. */
export interface MachineLoginFacts {
  readonly credentialId: string;
  /** What logs in: the host, a service on it, or the reader's pod. */
  readonly name: string;
  /** Who approved it, or "" for a pod's or a service's token login. */
  readonly approvedBy: string;
  readonly issuedAt: Date;
  readonly expiresAt: Date;
  readonly expired: boolean;
}

/** The registry as upstream's one poller keeps it, which `useAgentsList` starts. */
function useRegistry() {
  return useRead({ ...agentsQuery(), refetchOnMount: false });
}

/** Each agent row of the list, flat, in its groups' order. */
function rowsOf(list: Read<readonly AgentGroupRows[]>): AgentRowFacts[] {
  return list.state === "ready" ? list.data.flatMap((group) => group.rows) : [];
}

/**
 * Every machine a live session names, by name, with its counts, its most pressing session's state
 * and its newest activity. It is the agent registry grouped by `host`, so it adds no read to the
 * shell's one poll.
 */
export function useMachines(): Read<readonly MachineRowFacts[]> {
  const list = useAgentsList();
  const registry = useRegistry();
  if (registry.state !== "ready") return registry;
  const byHost = new Map<string, AgentRowFacts[]>();
  for (const row of rowsOf(list)) byHost.set(row.host, [...(byHost.get(row.host) ?? []), row]);
  const machines = machineList(registry.data).map((summary): MachineRowFacts => {
    const sessions = byHost.get(summary.host) ?? [];
    const groups = new Set(sessions.map((row) => row.group));
    return {
      ...summary,
      counts: sessionCountSentence(summary),
      group: AGENT_GROUPS.find((group) => groups.has(group)) ?? "quiet",
      needsYou: sessions.reduce((sum, row) => sum + row.needsYou, 0),
      lastActivity: new Date(Math.max(0, ...sessions.map((row) => row.lastActivity.getTime()))),
    };
  });
  return { state: "ready", data: machines, refreshError: registry.refreshError };
}

/** One machine: its tmux servers, sessions and windows from the registry alone, how old that
 *  drawing is, and its sessions as the Agents page draws them. */
export function useMachine(host: string): Read<MachineFacts> {
  const list = useAgentsList();
  const registry = useRegistry();
  const agents = registry.state === "ready" ? registry.data : undefined;
  // The grouping is the registry's alone, so it is built again only when the rows change.
  const grouping = useMemo(
    () => (agents === undefined ? undefined : machineGrouping(agents, host)),
    [agents, host]
  );
  if (registry.state !== "ready") return registry;
  if (grouping === undefined) return { state: "loading" };
  const sessions = rowsOf(list).filter((row) => row.host === host);
  return {
    state: "ready",
    data: {
      grouping,
      // The clock's part: read on every render, so the drawing ages while the page is open.
      age: machineDrawingAge(grouping, Date.now()),
      sessions,
      byId: new Map(sessions.map((row) => [row.sessionId, row])),
    },
    refreshError: registry.refreshError,
  };
}

function loginFacts(login: LauncherCredentialResp): MachineLoginFacts {
  return {
    credentialId: login.credential_id,
    name: machineName(login),
    approvedBy: login.subject == null ? login.approved_by : "",
    issuedAt: new Date(login.issued_at),
    expiresAt: new Date(login.expires_at),
    expired: login.expired,
  };
}

/** The reader's machine logins whose host is this machine, newest first. */
export function useMachineLogins(host: string): Read<readonly MachineLoginFacts[]> {
  return useRead(machineLoginsQuery(), {
    select: (data) =>
      (data.credentials ?? [])
        .filter((login) => login.host === host)
        .map(loginFacts)
        .sort((left, right) => right.issuedAt.getTime() - left.issuedAt.getTime()),
  });
}
