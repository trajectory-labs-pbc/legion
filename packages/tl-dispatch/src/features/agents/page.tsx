import { GroupHeader } from "@legion/ui/blocks/group-header";
import { ListRow } from "@legion/ui/blocks/list-row";
import { EmptyState, ErrorState, LoadingState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { Collapsible, CollapsibleContent } from "@legion/ui/components/collapsible";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { BotIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  type AgentGroup,
  type AgentGroupRows,
  type AgentRowFacts,
  useAgentsList,
} from "@/data/agents";
import { usePageNavigate } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { NeedsYouMark } from "@/parts/needs-you";
import { ViewHeader } from "@/parts/view-header";

import { AgentPeek } from "./peek";

/** Each group's glyph and its name: working, idle, gone quiet. */
const GROUP_SHAPES: Record<
  Exclude<AgentGroup, "needs-you">,
  { shape: StateShape; label: string }
> = {
  active: { shape: { kind: "pie", level: 2 }, label: "Active" },
  idle: { shape: { kind: "empty" }, label: "Idle" },
  quiet: { shape: { kind: "dashed" }, label: "Quiet" },
};

function StateMark({ agent }: { agent: AgentRowFacts }): ReactNode {
  if (agent.unresponsive) return <StateGlyph label="Unresponsive" shape={{ kind: "cross" }} />;
  if (agent.group === "needs-you") return <NeedsYouMark count={agent.needsYou} />;
  const { shape, label } = GROUP_SHAPES[agent.group];
  return <StateGlyph label={label} shape={shape} />;
}

interface ListActions {
  rows: readonly AgentRowFacts[];
  highlighted: string | undefined;
  highlight: (sessionId: string) => void;
  togglePeek: () => void;
  open: (sessionId: string) => void;
}

const useAgentsActions = defineActions(
  appCatalog,
  "agents",
  ({ rows, highlighted, highlight, togglePeek, open }: ListActions) => {
    const at = rows.findIndex((row) => row.sessionId === highlighted);
    const move = (step: number) => {
      const next = rows[Math.min(Math.max(at + step, 0), rows.length - 1)];
      if (next !== undefined) highlight(next.sessionId);
    };
    return {
      next: { run: () => move(1), enabled: rows.length > 0 },
      previous: { run: () => move(-1), enabled: rows.length > 0 },
      peek: { run: togglePeek, enabled: highlighted !== undefined },
      open: {
        run: () => {
          if (highlighted !== undefined) open(highlighted);
        },
        enabled: highlighted !== undefined,
      },
    };
  }
);

function AgentGroupSection({
  group,
  highlighted,
  onHighlight,
}: {
  group: AgentGroupRows;
  highlighted: string | undefined;
  onHighlight: (sessionId: string) => void;
}): ReactNode {
  const now = new Date();
  return (
    <Collapsible defaultOpen>
      <GroupHeader count={group.rows.length} title={group.label} />
      <CollapsibleContent>
        {group.rows.map((agent) => (
          <ListRow
            data-highlighted={agent.sessionId === highlighted ? "" : undefined}
            end={
              <>
                <Text className="hidden max-w-64 truncate md:inline" size="caption" tone="muted">
                  {agent.workingOn}
                </Text>
                <Time now={now} value={agent.lastActivity} />
              </>
            }
            key={agent.sessionId}
            leading={
              <span className="flex size-4 items-center justify-center">
                <StateMark agent={agent} />
              </span>
            }
            onPointerEnter={() => onHighlight(agent.sessionId)}
            render={<PageLink page={routes.agents.live} params={{ sessionId: agent.sessionId }} />}
            title={agent.name}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. Space peeks at the highlighted agent beside the
 * list; O opens its conversation.
 */
export function AgentsListPage(): ReactNode {
  const list = useAgentsList();
  const navigate = usePageNavigate();
  const [highlighted, setHighlighted] = useState<string>();
  const [peeked, setPeeked] = useState<string>();
  const rows = list.state === "ready" ? list.groups.flatMap((group) => group.rows) : [];
  const highlight = (sessionId: string) => {
    setHighlighted(sessionId);
    if (peeked !== undefined) setPeeked(sessionId);
  };
  useRegisterCommands(
    appCatalog,
    "agents",
    useAgentsActions({
      rows,
      highlighted,
      highlight,
      togglePeek: () => setPeeked(peeked === undefined ? highlighted : undefined),
      open: (sessionId) => navigate(routes.agents.live, { params: { sessionId } }),
    })
  );
  const peekedRow = rows.find((row) => row.sessionId === peeked);

  let body: ReactNode;
  if (list.state === "loading") {
    body = <LoadingState label="Loading agents" />;
  } else if (list.state === "error") {
    body = (
      <ErrorState
        description={
          <span className="flex flex-col items-center gap-3">
            {list.message}
            <Button onClick={list.retry} size="sm" variant="outline">
              Retry
            </Button>
          </span>
        }
        title="Could not load the agents"
      />
    );
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        description="An agent shows here once its session is running."
        icon={<BotIcon />}
        title="No live agents"
      />
    );
  } else {
    body = list.groups.map((group) => (
      <AgentGroupSection
        group={group}
        highlighted={highlighted}
        key={group.group}
        onHighlight={highlight}
      />
    ));
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader count={rows.length} title="Agents" />
      <div className="relative flex min-h-0 flex-1">
        <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
        {peekedRow === undefined ? null : (
          <AgentPeek agent={peekedRow} onClose={() => setPeeked(undefined)} />
        )}
      </div>
    </section>
  );
}
