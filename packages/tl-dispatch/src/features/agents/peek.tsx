import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import { type AgentRowFacts, useAgentPeek } from "@/data/agents";
import { Message } from "@/parts/conversation";
import { Markdown } from "@/parts/markdown";
import { ReadView } from "@/parts/read-view";
import { Peek } from "@/parts/record-list";
import { ActorFace, RecordCopies } from "@/parts/refs";

/** The last messages with the reader, compact as a chat's turns are (TY9). */
function PeekMessages({ agent }: { agent: AgentRowFacts }): ReactNode {
  const read = useAgentPeek(agent.sessionId, agent.name);
  const now = new Date();
  return (
    <ReadView
      empty={
        <Text render={<p />} tone="muted">
          No messages between you and this agent yet.
        </Text>
      }
      isEmpty={(messages) => messages.length === 0}
      kind="pane"
      noun="the messages"
      read={read}
    >
      {(messages) =>
        messages.map((message) => (
          <Message
            face={
              message.from === "agent" ? (
                <ActorFace kind="agent" name={message.author} />
              ) : undefined
            }
            from={message.from}
            key={message.key}
            name={message.author}
            time={<Time now={now} value={message.at} />}
          >
            <Markdown markdown={message.text} />
          </Message>
        ))
      }
    </ReadView>
  );
}

/**
 * A peek at one agent over the list (IV3): what it works on and its last messages with the
 * reader, with the way into its conversation. Its bar holds upstream's copies of a session, its ID
 * and its title (RF4). The list keeps its keys while it shows.
 */
export function AgentPeek({ agent }: { agent: AgentRowFacts }) {
  return (
    <Peek
      context="Agent"
      copies={<RecordCopies id={agent.sessionId} title={agent.name} />}
      label={`Peek: ${agent.name}`}
      open={{ label: "Open conversation" }}
      testId="agent-peek"
      properties={
        <PropertiesPanel stacked>
          <Property label="Working on">{agent.workingOn === "" ? null : agent.workingOn}</Property>
        </PropertiesPanel>
      }
      title={agent.name}
    >
      <PeekMessages agent={agent} />
    </Peek>
  );
}
