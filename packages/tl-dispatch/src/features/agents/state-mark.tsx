import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import type { ReactNode } from "react";

import type { AgentGroup, AgentRowFacts } from "@/data/agents";
import { NeedsYouMark } from "@/parts/needs-you";

/** Each group's glyph and its name: working, idle, gone quiet. */
const GROUP_SHAPES: Record<
  Exclude<AgentGroup, "needs-you">,
  { shape: StateShape; label: string }
> = {
  active: { shape: { kind: "pie", level: 2 }, label: "Active" },
  idle: { shape: { kind: "empty" }, label: "Idle" },
  quiet: { shape: { kind: "dashed" }, label: "Quiet" },
};

/** The agent's state in the row's 16 px leading slot (LR2), and beside its name in its
 *  conversation's bar: what waits on the reader is the one mark, at the slot's size. */
export function StateMark({ agent }: { agent: AgentRowFacts }): ReactNode {
  if (agent.unresponsive) return <StateGlyph label="Unresponsive" shape={{ kind: "cross" }} />;
  if (agent.group === "needs-you") {
    return <NeedsYouMark count={agent.needsYou} size="slot" />;
  }
  return <GroupGlyph group={agent.group} />;
}

/** A group's state, as its rows and its header draw it (LR7). */
export function GroupGlyph({ group }: { group: Exclude<AgentGroup, "needs-you"> }): ReactNode {
  const { shape, label } = GROUP_SHAPES[group];
  return <StateGlyph label={label} shape={shape} />;
}
