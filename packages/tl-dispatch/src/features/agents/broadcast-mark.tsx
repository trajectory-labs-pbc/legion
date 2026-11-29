import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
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

/** What became of one recipient's copy, in its row's leading slot (LR2). */
export function CopyMark({ state }: { state: CopyState }): ReactNode {
  const { shape, label } = COPY_SHAPES[state];
  return <StateGlyph label={label} shape={shape} />;
}
