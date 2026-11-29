import { type PieLevel, StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import type { ReactNode } from "react";

import type { CopyState } from "@/data/broadcasts";

const COPY_SHAPES: Record<CopyState, { shape: StateShape; label: string }> = {
  answered: { shape: { kind: "check" }, label: "Answered" },
  conversation: { shape: { kind: "check" }, label: "In its conversation" },
  failed: { shape: { kind: "cross" }, label: "Failed" },
  unsent: { shape: { kind: "cross" }, label: "Not sent" },
  queued: { shape: { kind: "dashed" }, label: "Queued" },
  sending: { shape: { kind: "pie", level: 1 }, label: "Sending" },
  asking: { shape: { kind: "dashed-dot" }, label: "Asking" },
  sent: { shape: { kind: "pie", level: 3 }, label: "Sent" },
};

/** What became of one recipient's copy, in one word: its glyph's name. */
export const copyWord = (state: CopyState): string => COPY_SHAPES[state].label;

/** What became of one recipient's copy, in its row's leading slot (LR2). */
export function CopyMark({ state }: { state: CopyState }): ReactNode {
  const { shape, label } = COPY_SHAPES[state];
  return <StateGlyph label={label} shape={shape} />;
}

// The pie whose wedge (a quarter, a half, three quarters, nearly whole) is nearest the share answered.
const pieLevel = (share: number): PieLevel =>
  share < 0.375 ? 1 : share < 0.625 ? 2 : share < 0.825 ? 3 : 4;

/** How far a broadcast's answers have come, in its row's leading slot (LR2): an empty ring before
 *  anyone answered, a ring with a pie of the share that did while it waits, a check disc when all
 *  did. */
export function BroadcastMark({
  replies,
  recipients,
}: {
  replies: number;
  recipients: number;
}): ReactNode {
  if (replies >= recipients) {
    return <StateGlyph label="All answered" shape={{ kind: "check" }} />;
  }
  const label = `Waiting: ${replies} of ${recipients} answered`;
  if (replies === 0) {
    return <StateGlyph label={label} shape={{ kind: "empty" }} />;
  }
  return (
    <StateGlyph label={label} shape={{ kind: "pie", level: pieLevel(replies / recipients) }} />
  );
}
