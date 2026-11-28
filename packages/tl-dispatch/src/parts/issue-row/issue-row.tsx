import { ListRow } from "@legion/ui/blocks/list-row";
import type { ReactNode } from "react";

import { type IssueSummary, issuePriorityOf } from "@/data/issues";
import { PriorityBars } from "@/parts/priority";
import { IssueLink, IssueRef, PersonRef } from "@/parts/refs";
import { StatusGlyph } from "@/parts/status";
import { KEY_SLOT } from "./key-column";

/** An issue's priority in words: "P1", or none. */
export function priorityName(value: number | null): string {
  const priority = issuePriorityOf(value);
  return priority === null ? "No priority" : `P${priority}`;
}

/**
 * An issue as one 36 px row (LR1, LR2): its priority bars, its key, its status glyph and its
 * title, with the assignee at the right, which hides below 768 px (LR2). The whole row opens the
 * issue's page. A list grouped by status leaves the status out (LR7). `highlighted` is the list's
 * one highlight, where the list keeps one (LR3); `current`, the row its peek shows. `keyWidth`
 * is the list's key column (`useKeyColumn`); without it the key keeps its own width, never cut.
 */
export function IssueRow({
  issue,
  highlighted,
  current = false,
  showStatus = true,
  keyWidth,
  onHighlight,
}: {
  issue: IssueSummary;
  highlighted?: boolean;
  current?: boolean;
  showStatus?: boolean;
  keyWidth?: number;
  onHighlight?: (key: string) => void;
}): ReactNode {
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={issue.key}
      end={
        issue.assignee === null ? undefined : (
          <span className="flex max-md:hidden">
            {issue.assignee === null ? null : <PersonRef login={issue.assignee} variant="avatar" />}
          </span>
        )
      }
      highlighted={highlighted}
      leading={
        <PriorityBars
          label={`Priority: ${priorityName(issue.priority)}`}
          rank={{ priority: issuePriorityOf(issue.priority) }}
        />
      }
      onPointerMove={onHighlight === undefined ? undefined : () => onHighlight(issue.key)}
      render={<IssueLink issueKey={issue.key} />}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="flex shrink-0" data-slot={KEY_SLOT} style={{ width: keyWidth }}>
            <IssueRef issueKey={issue.key} plain />
          </span>
          {showStatus ? <StatusGlyph status={issue.status} /> : null}
          <span className="min-w-0 truncate">{issue.title}</span>
        </span>
      }
    />
  );
}
