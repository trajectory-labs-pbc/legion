import { ListRow } from "@legion/ui/blocks/list-row";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import { Badge } from "@legion/ui/ui/badge";
import type { ReactNode } from "react";

import { AgentIcon } from "@/commands/icons";
import {
  holderOf,
  type IssueHolder,
  type IssueSummary,
  labelsOf,
  priorityOf,
  projectOf,
} from "@/data/issues/fields";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useRowHighlight } from "@/parts/list";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";
import type { IssuesGrouping } from "./address";

/** The fields a row leaves out because its group shows them (LR7). */
export interface HiddenFields {
  priority: boolean;
  project: boolean;
  assignee: boolean;
}

/** The field each grouping shows in its header, which its rows hide. */
export const hiddenBy = (grouping: IssuesGrouping): HiddenFields => ({
  priority: grouping === "priority",
  project: grouping === "project",
  assignee: grouping === "assignee",
});

const GLYPH = "mr-2 inline align-middle";

const priorityLabel = (level: number | null) =>
  level === null ? "No priority" : `Priority: P${level}`;

/** Who works the issue, as an avatar named for the reader: the session's agent glyph, or the
 *  person's initial. */
function HolderAvatar({ holder }: { holder: IssueHolder | undefined }): ReactNode {
  // The place stays, so the time lines up down the list.
  if (holder === undefined) return <span aria-hidden className="size-6 shrink-0" />;
  const label =
    holder.kind === "session"
      ? `Claimed by session ${holder.id}`
      : holder.claimed
        ? `Claimed by ${holder.id}`
        : `Assigned to ${holder.id}`;
  return (
    <span aria-label={label} className="flex" data-holder={holder.kind} role="img">
      <Avatar size="sm">
        <AvatarFallback>
          {holder.kind === "session" ? (
            <AgentIcon aria-hidden className="size-3.5" />
          ) : (
            holder.id.charAt(0).toUpperCase()
          )}
        </AvatarFallback>
      </Avatar>
    </span>
  );
}

/**
 * An open issue as one row (LR1, LR2 without the selection box): its priority, key, status and
 * title, then its labels, project, holder and age. The whole row links to the issue's page (LR4).
 */
export function IssueRow({
  issue,
  now,
  hidden,
  projectName,
}: {
  issue: IssueSummary;
  /** The instant the row's age is counted to. */
  now: Date;
  hidden: HiddenFields;
  projectName: (key: string) => string;
}): ReactNode {
  const highlight = useRowHighlight(issue.key);
  const holder = holderOf(issue);
  // Grouped by assignee, the header names the assignee; another's claim still shows.
  const assigneeOnly = holder?.kind === "person" && !holder.claimed;
  return (
    <ListRow
      {...highlight}
      end={
        <>
          {labelsOf(issue).map((label) => (
            <Badge key={label} variant="outline">
              {label}
            </Badge>
          ))}
          {hidden.project ? null : (
            <span className={textVariants({ size: "caption", tone: "muted" })}>
              {projectName(projectOf(issue.key))}
            </span>
          )}
          <HolderAvatar holder={hidden.assignee && assigneeOnly ? undefined : holder} />
          <Time now={now} value={new Date(issue.updated_at)} />
        </>
      }
      render={<PageLink page={routes.issue.issue} params={{ key: issue.key }} />}
      title={
        <>
          {hidden.priority ? null : (
            <PriorityBars
              className={GLYPH}
              label={priorityLabel(priorityOf(issue))}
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
}
