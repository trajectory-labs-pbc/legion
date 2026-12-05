import { ListRow } from "@legion/ui/blocks/list-row";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import { Badge } from "@legion/ui/ui/badge";
import { memo, type ReactNode } from "react";

import { AgentIcon } from "@/commands/icons";
import {
  holderOf,
  type IssueHolder,
  type IssueSummary,
  issueProject,
  labelsOf,
  priorityOf,
} from "@/data/issues/fields";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useRowHighlight } from "@/parts/list";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";
import {
  GROUPINGS,
  type IssuesGrouping,
  type PriorityValue,
  priorityName,
  priorityValue,
} from "./address";

/** The fields a row leaves out because its group shows them (LR7). */
export interface HiddenFields {
  priority: boolean;
  project: boolean;
  assignee: boolean;
}

const HIDDEN = new Map(
  GROUPINGS.map((grouping): [IssuesGrouping, HiddenFields] => [
    grouping,
    {
      priority: grouping === "priority",
      project: grouping === "project",
      assignee: grouping === "assignee",
    },
  ])
);
const NONE_HIDDEN: HiddenFields = { priority: false, project: false, assignee: false };

/** The field each grouping shows in its header, which its rows hide; one object per grouping,
 *  so a memoized row keeps it. */
export const hiddenBy = (grouping: IssuesGrouping): HiddenFields =>
  HIDDEN.get(grouping) ?? NONE_HIDDEN;

const GLYPH = "mr-2 inline align-middle";

const priorityLabel = (value: PriorityValue) =>
  value === "none" ? priorityName(value) : `Priority: ${priorityName(value)}`;

// Below 768 px a row keeps its title, holder and age.
const WIDE_ONLY = "max-md:hidden";

/** Who works the issue, as an avatar named for the reader: a session's agent glyph, or the
 *  actor's or the assignee's initial. */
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

/** The first label, then how many more the row does not draw, named by their count. */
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

/**
 * An open issue as one row (LR1, LR2 without the selection box): its priority, key, status and
 * title, then its first label, project, holder and age. The whole row links to the issue's page
 * (LR4).
 */
export const IssueRow = memo(function IssueRow({
  issue,
  now,
  hidden,
  projectName,
}: {
  issue: IssueSummary;
  /** The instant the row's age is counted to, in milliseconds. */
  now: number;
  hidden: HiddenFields;
  projectName: (key: string) => string;
}): ReactNode {
  const highlight = useRowHighlight(issue.key);
  const holder = holderOf(issue);
  // Grouped by assignee, the header names the assignee; a claim still shows.
  const assigneeOnly = holder?.kind === "assignee";
  return (
    <ListRow
      {...highlight}
      end={
        <>
          <Labels labels={labelsOf(issue)} />
          {hidden.project ? null : (
            <span
              className={cn(
                textVariants({ size: "caption", tone: "muted" }),
                "max-w-32 truncate",
                WIDE_ONLY
              )}
            >
              {projectName(issueProject(issue.key))}
            </span>
          )}
          <HolderAvatar holder={hidden.assignee && assigneeOnly ? undefined : holder} />
          <Time now={new Date(now)} value={new Date(issue.updated_at)} />
        </>
      }
      render={<PageLink page={routes.issue.issue} params={{ key: issue.key }} />}
      title={
        <>
          {hidden.priority ? null : (
            <PriorityBars
              className={GLYPH}
              label={priorityLabel(priorityValue(issue))}
              rank={{ priority: priorityOf(issue) }}
            />
          )}
          <span className="mr-2 text-muted-foreground tabular-nums">{issue.key}</span>
          <StatusGlyph className={GLYPH} status={issue.status} />
          <span>{issue.title}</span>
        </>
      }
    />
  );
});
