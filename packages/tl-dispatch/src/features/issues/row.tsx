import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import { Badge } from "@legion/ui/ui/badge";
import type { ReactNode } from "react";

import { AgentIcon } from "@/commands/icons";
import {
  holderOf,
  type IssueHolder,
  type IssueSummary,
  issueProject,
  labelsOf,
  priorityName,
  priorityOf,
  priorityValue,
} from "@/data/issues/fields";
import type { IssuesContext } from "@/data/issues/list";
import type { RowParts, RowScope } from "@/parts/list-page";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";
import type { IssuesGrouping } from "./groups";

const GLYPH = "mr-2 inline align-middle";

const WIDE_ONLY = "max-md:hidden";

function HolderAvatar({ holder }: { holder: IssueHolder | undefined }): ReactNode {
  // The place stays, so the time lines up down the list.
  if (holder === undefined) return <span aria-hidden className="size-6 shrink-0" />;
  const label =
    holder.kind === "assignee" ? `Assigned to ${holder.name}` : `Claimed by ${holder.name}`;
  return (
    <span aria-label={label} className="flex" data-holder={holder.kind} role="img">
      <Avatar size="sm">
        <AvatarFallback>
          {holder.kind === "session" ? (
            <AgentIcon aria-hidden className="size-3.5" />
          ) : (
            holder.name.charAt(0).toUpperCase()
          )}
        </AvatarFallback>
      </Avatar>
    </span>
  );
}

function Labels({ labels }: { labels: readonly string[] }): ReactNode {
  const [first] = labels;
  if (first === undefined) return null;
  const more = labels.length - 1;
  return (
    <span className={cn("flex min-w-0 items-center gap-1", WIDE_ONLY)}>
      <Badge className="max-w-32 truncate" variant="outline">
        {first}
      </Badge>
      {more === 0 ? null : (
        <span className={textVariants({ size: "caption", tone: "muted" })}>
          <span aria-hidden="true">{`+${more}`}</span>
          <span className="sr-only">{more === 1 ? "1 more label" : `${more} more labels`}</span>
        </span>
      )}
    </span>
  );
}

function priorityLabel(issue: IssueSummary): string {
  const value = priorityValue(issue);
  return value === "none" ? priorityName(value) : `Priority: ${priorityName(value)}`;
}

// A row leaves out the field its group's header shows.
export function issueRow(
  issue: IssueSummary,
  { context, grouping, now }: RowScope<IssuesContext, IssuesGrouping>
): RowParts {
  const holder = holderOf(issue);
  // Grouped by assignee, the header names the assignee; a claim still shows.
  const inHeader = grouping === "assignee" && holder?.kind === "assignee";
  return {
    title: (
      <>
        {grouping === "priority" ? null : (
          <PriorityBars
            className={GLYPH}
            label={priorityLabel(issue)}
            rank={{ priority: priorityOf(issue) }}
          />
        )}
        <span className="mr-2 text-muted-foreground tabular-nums">{issue.key}</span>
        <StatusGlyph className={GLYPH} status={issue.status} />
        <span>{issue.title}</span>
      </>
    ),
    end: (
      <>
        <Labels labels={labelsOf(issue)} />
        {grouping === "project" ? null : (
          <span
            className={cn(
              textVariants({ size: "caption", tone: "muted" }),
              "max-w-32 truncate",
              WIDE_ONLY
            )}
          >
            {context.projectName(issueProject(issue.key))}
          </span>
        )}
        <HolderAvatar holder={inHeader ? undefined : holder} />
        <Time now={new Date(now)} value={new Date(issue.updated_at)} />
      </>
    ),
  };
}
