import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState, ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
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
import { SkeletonRows } from "@/loading/page-skeleton";
import { usePageNavigate } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { useFoldGroups } from "@/parts/fold-group";
import { NeedsYouMark } from "@/parts/needs-you";
import { AgentLink } from "@/parts/refs";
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

/** The agent's state in the row's 16 px leading slot (LR2): what waits on the reader is the
 *  one mark, at the slot's size. */
function StateMark({ agent }: { agent: AgentRowFacts }): ReactNode {
  if (agent.unresponsive) return <StateGlyph label="Unresponsive" shape={{ kind: "cross" }} />;
  if (agent.group === "needs-you") {
    return <NeedsYouMark className="h-4 min-w-4 px-0.5" count={agent.needsYou} />;
  }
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

/** One agent's row: its state, its name, then what it works on (from 768 px) and when it last
 *  acted (LR13). */
function AgentRow({
  agent,
  now,
  highlighted,
  current,
  onHighlight,
}: {
  agent: AgentRowFacts;
  now: Date;
  highlighted: boolean;
  current: boolean;
  onHighlight: (sessionId: string) => void;
}): ReactNode {
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={agent.sessionId}
      end={
        <>
          <Text className="max-w-64 truncate max-md:hidden" size="caption" tone="muted">
            {agent.workingOn}
          </Text>
          <Time now={now} value={agent.lastActivity} />
        </>
      }
      highlighted={highlighted}
      leading={<StateMark agent={agent} />}
      onPointerMove={() => onHighlight(agent.sessionId)}
      render={<AgentLink sessionId={agent.sessionId} />}
      title={agent.name}
    />
  );
}

/** The agents in upstream's groups, each under its header, which folds it; the folds are kept. */
function AgentGroups({
  groups,
  highlighted,
  peeked,
  onHighlight,
}: {
  groups: readonly AgentGroupRows[];
  highlighted: string | undefined;
  peeked: string | undefined;
  onHighlight: (sessionId: string) => void;
}): ReactNode {
  const now = new Date();
  const listGroups = useFoldGroups(
    "agents.state",
    groups.map((group) => ({
      key: group.group,
      count: group.rows.length,
      title: group.label,
      rows: group.rows.map((agent) => ({
        key: agent.sessionId,
        node: (
          <AgentRow
            agent={agent}
            current={agent.sessionId === peeked}
            highlighted={agent.sessionId === highlighted}
            now={now}
            onHighlight={onHighlight}
          />
        ),
      })),
    }))
  );
  return <ListView aria-label="Agents" groups={listGroups} />;
}

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. P peeks at the highlighted agent beside the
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
    body = <SkeletonRows label="Loading agents" />;
  } else if (list.state === "error") {
    // The server's message is no sentence for the reader (ES6).
    body = (
      <ErrorState
        action={
          <Button onClick={list.retry} size="sm" variant="outline">
            Retry
          </Button>
        }
        description="Dispatch did not send them."
        title="Could not load the agents."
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
    body = (
      <AgentGroups
        groups={list.groups}
        highlighted={highlighted}
        onHighlight={highlight}
        peeked={peeked}
      />
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader count={rows.length} title="Agents" />
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>
        {peekedRow === undefined ? null : (
          <AgentPeek agent={peekedRow} onClose={() => setPeeked(undefined)} />
        )}
      </div>
    </section>
  );
}
