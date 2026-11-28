import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState, ErrorState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { BotIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type AgentGroup, type AgentRowFacts, useAgentsList } from "@/data/agents";
import { SkeletonRows } from "@/loading/page-skeleton";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { useFoldGroups } from "@/parts/fold-group";
import { NeedsYouMark } from "@/parts/needs-you";
import { useRecordList } from "@/parts/record-list";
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

/** One agent's row: its state, its name, then what it works on (from 768 px) and when it last
 *  acted (LR2). */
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

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. It walks and opens as every list does (LR3, LR4):
 * `j` and `k` move the highlight, Enter and `o` open the conversation, the peek shows beside the
 * list in `?item=`, and Escape closes it.
 */
export function AgentsListPage(): ReactNode {
  const list = useAgentsList();
  const navigate = usePageNavigate();
  const { item } = usePageSearch(routes.agents.list);
  const groups = list.state === "ready" ? list.groups : [];
  const rows = groups.flatMap((group) => group.rows);
  const peekedRow = rows.find((row) => row.sessionId === item);
  // The agents in upstream's groups, each under its header, which folds it; the folds are kept.
  const folds = useFoldGroups(
    "agents.state",
    groups.map((group) => ({
      key: group.group,
      count: group.rows.length,
      title: group.label,
      rows: group.rows,
    })),
    (agent) => agent.sessionId,
    item
  );
  const peeked = peekedRow?.sessionId;
  const { highlighted, highlight } = useRecordList({
    ids: folds.walk.map((agent) => agent.sessionId),
    peeked,
    onOpen: (sessionId) => navigate(routes.agents.live, { params: { sessionId } }),
    onPeek: (sessionId) =>
      navigate(routes.agents.list, {
        search: sessionId === undefined ? {} : { item: sessionId },
        replace: true,
      }),
  });

  let body: ReactNode;
  if (list.state === "loading") {
    body = <SkeletonRows grouped label="Loading agents" />;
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
    const now = new Date();
    body = (
      <ListView
        aria-label="Agents"
        groups={folds.draw((agent) => (
          <AgentRow
            agent={agent}
            current={agent.sessionId === peeked}
            highlighted={agent.sessionId === highlighted}
            now={now}
            onHighlight={highlight}
          />
        ))}
      />
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader count={list.state === "ready" ? rows.length : undefined} title="Agents" />
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>
        {peekedRow === undefined ? null : <AgentPeek agent={peekedRow} />}
      </div>
    </section>
  );
}
