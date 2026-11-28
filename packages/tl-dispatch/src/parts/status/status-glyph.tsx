import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import type { ComponentProps, ReactNode } from "react";

import { type IssueStatus, isIssueStatus } from "@/data/issues";

/** The one table of an issue's statuses: each one's glyph and its name (SP1). */
export const STATUS_GLYPHS = {
  triage: { label: "Triage", shape: { kind: "arrows" } },
  icebox: { label: "Icebox", shape: { kind: "dashed-dot" } },
  backlog: { label: "Backlog", shape: { kind: "dashed" } },
  todo: { label: "Todo", shape: { kind: "empty" } },
  in_progress: { label: "In progress", shape: { kind: "pie", level: 1 } },
  testing: { label: "Testing", shape: { kind: "pie", level: 2 } },
  needs_review: { label: "Needs review", shape: { kind: "pie", level: 3 } },
  retro: { label: "Retro", shape: { kind: "pie", level: 4 } },
  done: { label: "Done", shape: { kind: "check" } },
} as const satisfies Record<IssueStatus, { label: string; shape: StateShape }>;

/** A status's name; one the table does not know reads as it is written. */
export function statusLabel(status: string): string {
  return isIssueStatus(status) ? STATUS_GLYPHS[status].label : status;
}

/** An issue's status as its glyph, named "Status: …" for a reader. */
export function StatusGlyph({
  status,
  ...props
}: Omit<ComponentProps<typeof StateGlyph>, "shape" | "label"> & { status: string }): ReactNode {
  const shape: StateShape = isIssueStatus(status) ? STATUS_GLYPHS[status].shape : { kind: "empty" };
  return <StateGlyph label={`Status: ${statusLabel(status)}`} shape={shape} {...props} />;
}
