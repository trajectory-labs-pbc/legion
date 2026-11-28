import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type AgentRowFacts, useAgentPeek } from "@/data/agents";
import { ReadFailure } from "@/data/read-failure";
import { PaneSkeleton } from "@/loading/page-skeleton";
import { Message } from "@/parts/conversation";
import { Markdown } from "@/parts/markdown";
import { Peek } from "@/parts/record-list";
import { RecordKey, recordHref } from "@/parts/refs";

const usePeekActions = defineActions(appCatalog, "agent-peek", (onClose: () => void) => ({
  close: { run: onClose },
}));

/** The last messages with the reader, compact as a chat's turns are (TY9). */
function PeekMessages({ agent }: { agent: AgentRowFacts }): ReactNode {
  const read = useAgentPeek(agent.sessionId, agent.name);
  const now = new Date();
  if (read.state === "loading") return <PaneSkeleton label="Loading messages" />;
  if (read.state === "error") return <ReadFailure fault={read} noun="the messages" />;
  if (read.data.length === 0) {
    return (
      <Text render={<p />} tone="muted">
        No messages between you and this agent yet.
      </Text>
    );
  }
  return read.data.map((message) => (
    <Message
      from={message.from}
      key={message.key}
      name={message.author}
      time={<Time now={now} value={message.at} />}
    >
      <Markdown markdown={message.text} />
    </Message>
  ));
}

/**
 * A peek at one agent over the list (IV3, IV9): what it works on and its last messages with the
 * reader, with the way into its conversation. The list keeps its keys while it shows.
 */
export function AgentPeek({ agent, onClose }: { agent: AgentRowFacts; onClose: () => void }) {
  useRegisterCommands(appCatalog, "agent-peek", usePeekActions(onClose));
  return (
    <Peek
      close="agent-peek.close"
      context="Agent"
      label={`Peek: ${agent.name}`}
      open={{ commandId: "agents.open", label: "Open conversation" }}
      testId="agent-peek"
      properties={
        <PropertiesPanel stacked>
          <Property label="ID">
            <RecordKey
              href={recordHref.agent(agent.sessionId)}
              id={agent.sessionId}
              reference={{ kind: "agent-session", session: agent.sessionId }}
            />
          </Property>
          <Property label="Working on">{agent.workingOn === "" ? null : agent.workingOn}</Property>
        </PropertiesPanel>
      }
      title={agent.name}
    >
      <PeekMessages agent={agent} />
    </Peek>
  );
}
