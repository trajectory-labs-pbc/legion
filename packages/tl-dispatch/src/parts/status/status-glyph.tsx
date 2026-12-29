import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import type { ComponentProps, ReactNode } from "react";

import { type IssueStatus, isIssueStatus, statusText } from "@/data/issues/fields";

/** The one table from a status to its glyph's shape. */
const SHAPES: Record<IssueStatus, StateShape> = {
  triage: { kind: "arrows" },
  icebox: { kind: "dashed" },
  backlog: { kind: "dashed-dot" },
  todo: { kind: "empty" },
  in_progress: { kind: "pie", level: 1 },
  testing: { kind: "pie", level: 2 },
  needs_review: { kind: "pie", level: 3 },
  retro: { kind: "pie", level: 4 },
  done: { kind: "check" },
};

/** An issue's status as its glyph, named "Status: <label>"; a status this app does not know draws
 *  the empty ring under the name the server wrote. */
export function StatusGlyph({
  status,
  ...props
}: Omit<ComponentProps<typeof StateGlyph>, "shape" | "label"> & { status: string }): ReactNode {
  const shape = isIssueStatus(status) ? SHAPES[status] : SHAPES.todo;
  return <StateGlyph label={`Status: ${statusText(status)}`} shape={shape} {...props} />;
}
