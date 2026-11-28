import { useQuery } from "@tanstack/react-query";

import type { Agent } from "@/upstream/contract";
import { useAgentText, usePinnedAgents, useRegistryPolling } from "@/upstream/data-hooks";
import {
  AGENT_GROUP_LABELS,
  AGENT_GROUPS,
  type AgentGroup,
  agentGroup,
  orderAgents,
  storedMessages,
  tallyBySession,
  waitingOnYou,
} from "@/upstream/logic/agents";
import {
  agentMessagesQuery,
  agentsQuery,
  inboxQuery,
  userAgentStateQuery,
} from "@/upstream/queries";

import { type Read, useRead } from "./read";
import { useSession } from "./session";

export type { AgentGroup } from "@/upstream/logic/agents";

/** One agent as its row on the Agents page draws it. */
export interface AgentRowFacts {
  readonly sessionId: string;
  readonly name: string;
  readonly group: AgentGroup;
  readonly unresponsive: boolean;
  /** What it works on: its roles, else its directory. */
  readonly workingOn: string;
  /** Its newest Dispatch activity, else when the registry last saw it. */
  readonly lastActivity: Date;
  /** Its questions that wait on the reader, and its replies they have not read. */
  readonly needsYou: number;
}

export interface AgentGroupRows {
  readonly group: AgentGroup;
  readonly label: string;
  readonly rows: readonly AgentRowFacts[];
}

function workingOn(agent: Agent): string {
  const roles = agent.roles ?? [];
  return roles.length > 0 ? roles.join(", ") : agent.dir;
}

/**
 * The live agents in upstream's four groups (Needs you, Active, Idle, Quiet), each in upstream's
 * order: pinned first, then what waits on the reader. An empty group is left out. The registry is
 * read through `useRead`, so a refusal has no Retry, and kept fresh by upstream's one poller.
 */
export function useAgentsList(): Read<readonly AgentGroupRows[]> {
  useRegistryPolling(true);
  // The poller refreshes the list, so a mount asks for no second read inside its 15 s.
  const read = useRead({ ...agentsQuery(), refetchOnMount: false });
  const inbox = useQuery(inboxQuery());
  const states = useQuery(userAgentStateQuery()).data ?? {};
  const session = useSession();
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const pinned = usePinnedAgents();
  const names = useAgentText();
  if (read.state !== "ready") return read;
  const agents = read.data;
  const needsYou = tallyBySession(waitingOnYou(inbox.data ?? [], viewer));
  const now = Date.now();
  const grouped = new Map<AgentGroup, Agent[]>(AGENT_GROUPS.map((group) => [group, []]));
  for (const agent of agents) {
    const unread = states[agent.session_id]?.unread_replies ?? 0;
    grouped.get(agentGroup(agent, needsYou.get(agent.session_id) ?? 0, unread, now))?.push(agent);
  }
  const groups = AGENT_GROUPS.flatMap((group): AgentGroupRows[] => {
    const rows = orderAgents(grouped.get(group) ?? [], pinned, needsYou).map(
      (agent): AgentRowFacts => ({
        sessionId: agent.session_id,
        name: names.sessionText(agent.session_id, agent.title),
        group,
        unresponsive: agent.state === "unresponsive",
        workingOn: workingOn(agent),
        lastActivity: new Date(agent.last_activity ?? agent.last_seen),
        needsYou:
          (needsYou.get(agent.session_id) ?? 0) + (states[agent.session_id]?.unread_replies ?? 0),
      })
    );
    return rows.length === 0 ? [] : [{ group, label: AGENT_GROUP_LABELS[group], rows }];
  });
  return { state: "ready", data: groups, refreshError: read.refreshError };
}

/** An agent's name as the registry knows it, else its short session id. */
export function useAgentName(sessionId: string): string {
  return useAgentText().sessionText(sessionId, undefined);
}

/** One message of a peek: who wrote it, when, and its text. */
export interface PeekMessage {
  readonly key: string;
  readonly from: "agent" | "person";
  readonly author: string;
  readonly at: Date;
  readonly text: string;
}

/** How many of a session's last messages a peek shows. */
const PEEK_MESSAGES = 4;

/** The last messages between the reader and a session, as Dispatch keeps them, oldest first. */
export function useAgentPeek(sessionId: string, name: string): Read<readonly PeekMessage[]> {
  return useRead(agentMessagesQuery(sessionId), {
    select: (data) =>
      storedMessages(data)
        .slice(-PEEK_MESSAGES)
        .map((message): PeekMessage => {
          const fromSession = message.author.kind === "session" && message.author.id === sessionId;
          return {
            key: message.id,
            from: fromSession ? "agent" : "person",
            author: fromSession ? name : message.author.id,
            at: new Date(message.created_at),
            text: message.body,
          };
        }),
  });
}
