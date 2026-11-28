import { ListRow, rowFillClass } from "@legion/ui/blocks/list-row";
import { Avatar, AvatarFallback } from "@legion/ui/components/avatar";
import { Checkbox } from "@legion/ui/components/checkbox";
import { Time } from "@legion/ui/components/time";
import { Tooltip, TooltipContent, TooltipTrigger } from "@legion/ui/components/tooltip";
import { cn, isDrawn } from "@legion/ui/lib/utils";
import { Bot, Check, CircleHelp, Diamond, type LucideIcon, Reply, Sparkles } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import type { InboxRowFacts, RowPriority, RowUrgency } from "@/data/inbox/row";
import { PriorityBars } from "@/parts/priority";

const KIND_ICONS: Record<InboxRowFacts["type"], LucideIcon> = {
  agent: Sparkles,
  approval: Check,
  decision: Diamond,
  question: CircleHelp,
  reply: Reply,
};

/** A row's kind as its icon, named for a reader: a kind group's glyph (LR7). */
export function KindGlyph({ facts }: { facts: InboxRowFacts }): ReactNode {
  const Kind = KIND_ICONS[facts.type];
  return <Kind aria-label={facts.kindLabel} className="size-3.5 shrink-0" role="img" />;
}

/** The writer's face, or the agent glyph, with the row's kind as a badge on its corner. The badge
 *  takes the row's current fill, so it reads as cut out of the avatar in every mark (GP5). */
function RowAvatar({ facts }: { facts: InboxRowFacts }): ReactNode {
  const Kind = KIND_ICONS[facts.type];
  const { actor } = facts;
  return (
    <span className="relative flex">
      <Avatar size="row">
        <AvatarFallback>
          {actor.agent ? <Bot aria-hidden className="size-4" /> : actor.id.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span
        aria-label={facts.kindLabel}
        className={cn(
          "absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full text-foreground",
          rowFillClass
        )}
        role="img"
      >
        <Kind aria-hidden className="size-3" />
      </span>
    </span>
  );
}

/** An ask's urgency as bars, with the issue's priority in its tooltip and its name. */
function UrgencyBars({
  urgency,
  priority,
}: {
  urgency: RowUrgency;
  priority: RowPriority;
}): ReactNode {
  const label = `Urgency: ${urgency.label} · ${priority.label}`;
  return (
    <Tooltip>
      {/* Above the content's click area, so the pointer reaches the tooltip. */}
      <TooltipTrigger render={<span className="relative flex" />}>
        <PriorityBars label={label} rank={{ urgency: urgency.value }} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** The selection box, which takes the avatar's place on hover, on focus and while any row is
 *  selected (LR6). */
export function RowSelectBox({
  rowTitle,
  ...props
}: Omit<ComponentProps<typeof Checkbox>, "aria-label"> & { rowTitle: string }): ReactNode {
  return <Checkbox aria-label={`Select ${rowTitle}`} {...props} />;
}

/**
 * A row of the Inbox, in two lines: the owner and the title 8 px apart, at the right an ask's
 * urgency bars or a thread's unread dot (LR2), and the preview over the time. An ask has no dot.
 * A row in an urgency group shows no bars, because its group shows the urgency (LR7).
 */
export function InboxRowView({
  facts,
  owner,
  title,
  preview,
  now,
  urgencyShown = true,
  ...props
}: Omit<
  ComponentProps<typeof ListRow>,
  // The row's height is the block's token: no caller's class or style replaces it.
  "title" | "description" | "leading" | "end" | "descriptionEnd" | "className" | "style"
> & {
  facts: InboxRowFacts;
  /** The owning issue's key, or the document's name. */
  owner?: ReactNode;
  title: ReactNode;
  /** Line two: the question, or the newest reply. */
  preview: ReactNode;
  /** The instant the row's age is counted to. */
  now: Date;
  /** Whether an ask draws its urgency bars; not where its group shows the urgency. */
  urgencyShown?: boolean;
}): ReactNode {
  const unread = facts.kind === "thread" && facts.unread;
  return (
    <ListRow
      description={preview}
      descriptionEnd={<Time now={now} value={facts.at} />}
      end={
        facts.kind === "ask" && urgencyShown ? (
          <UrgencyBars priority={facts.priority} urgency={facts.urgency} />
        ) : unread ? (
          <span aria-label="Unread" className="size-2 rounded-full bg-foreground" role="img" />
        ) : undefined
      }
      leading={<RowAvatar facts={facts} />}
      title={
        <>
          {isDrawn(owner) ? <span className="mr-2 text-muted-foreground">{owner}</span> : null}
          <span>{title}</span>
        </>
      }
      {...props}
    />
  );
}
