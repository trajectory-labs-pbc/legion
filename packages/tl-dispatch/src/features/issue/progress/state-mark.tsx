import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import type { ReactNode } from "react";

import type { StepState } from "@/data/issue/progress";

const STATES: Record<StepState, { shape: StateShape; label: string }> = {
  failed: { label: "Failed", shape: { kind: "cross" } },
  passed: { label: "Passed", shape: { kind: "check" } },
  running: { label: "Running", shape: { kind: "pie", level: 2 } },
  waiting: { label: "Not started", shape: { kind: "empty" } },
};

/** The state of a step, a task or a check. */
export function StateMark({
  state,
  label = STATES[state].label,
}: {
  state: StepState;
  label?: string | undefined;
}): ReactNode {
  return <StateGlyph label={label} shape={STATES[state].shape} />;
}

export const countIn = (rows: readonly { state: StepState }[], state: StepState): number =>
  rows.filter((row) => row.state === state).length;
