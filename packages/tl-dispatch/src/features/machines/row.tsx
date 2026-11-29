import { ListRow } from "@legion/ui/blocks/list-row";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import type { MachineRowFacts } from "@/data/machines";
import { GroupGlyph } from "@/parts/agent-state";
import { NeedsYouMark } from "@/parts/needs-you";
import { MachineLink } from "@/parts/refs";

/** A machine's state in the row's leading slot (LR2): its most pressing session's, as the Agents
 *  page draws a session; what waits on the reader is the one mark, with its count. */
export function MachineMark({ machine }: { machine: MachineRowFacts }): ReactNode {
  if (machine.group === "needs-you") return <NeedsYouMark count={machine.needsYou} size="slot" />;
  return <GroupGlyph group={machine.group} />;
}

/**
 * A machine as one 36 px row: its state, its name, then its session counts (from 768 px) and its
 * sessions' newest activity (LR2). The whole row opens its page; `current` marks the row its peek
 * shows.
 */
export function MachineRow({
  machine,
  now,
  highlighted,
  current,
  onHighlight,
}: {
  machine: MachineRowFacts;
  now: Date;
  highlighted: boolean;
  current: boolean;
  onHighlight: (host: string) => void;
}): ReactNode {
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={machine.host}
      end={
        <>
          <Text className="tabular-nums max-md:hidden" size="caption" tone="muted">
            {machine.counts}
          </Text>
          {machine.lastActivity.getTime() === 0 ? null : (
            <Time now={now} value={machine.lastActivity} />
          )}
        </>
      }
      highlighted={highlighted}
      leading={<MachineMark machine={machine} />}
      onPointerMove={() => onHighlight(machine.host)}
      render={<MachineLink host={machine.host} />}
      title={machine.host}
    />
  );
}
