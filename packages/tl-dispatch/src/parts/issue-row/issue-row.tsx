import { ListRow } from "@legion/ui/blocks/list-row";
import { Avatar, AvatarFallback } from "@legion/ui/components/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@legion/ui/components/tooltip";
import type { ReactNode } from "react";

import { type IssueSummary, issuePriorityOf } from "@/data/issues";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";

/** An issue's priority in words: "P1", or none. */
export function priorityName(value: number | null): string {
  const priority = issuePriorityOf(value);
  return priority === null ? "No priority" : `P${priority}`;
}

/** The person an issue is with, as a 20 px avatar, named in its tooltip. */
export function Assignee({ login }: { login: string | null }): ReactNode {
  if (login === null) return null;
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="relative flex" />}>
        <Avatar aria-label={`Assignee: ${login}`} role="img" size="sm">
          <AvatarFallback>{login.charAt(0).toUpperCase()}</AvatarFallback>
        </Avatar>
      </TooltipTrigger>
      <TooltipContent>{login}</TooltipContent>
    </Tooltip>
  );
}

/**
 * An issue as one 36 px row (LR1, LR2): its priority bars, its key, its status glyph and its
 * title, with the assignee at the right. The whole row opens the issue's page. A list grouped by
 * status leaves the status out (LR7).
 */
export function IssueRow({
  issue,
  highlighted = false,
  showStatus = true,
  onHighlight,
}: {
  issue: IssueSummary;
  highlighted?: boolean;
  showStatus?: boolean;
  onHighlight?: (key: string) => void;
}): ReactNode {
  return (
    <ListRow
      data-highlighted={highlighted ? "" : undefined}
      data-record-id={issue.key}
      end={<Assignee login={issue.assignee} />}
      leading={
        <PriorityBars
          label={`Priority: ${priorityName(issue.priority)}`}
          rank={{ priority: issuePriorityOf(issue.priority) }}
        />
      }
      onPointerMove={onHighlight === undefined ? undefined : () => onHighlight(issue.key)}
      render={<PageLink page={routes.issue.issue} params={{ key: issue.key }} />}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="w-16 shrink-0 truncate text-muted-foreground tabular-nums">
            {issue.key}
          </span>
          {showStatus ? <StatusGlyph status={issue.status} /> : null}
          <span className="min-w-0 truncate">{issue.title}</span>
        </span>
      }
    />
  );
}
