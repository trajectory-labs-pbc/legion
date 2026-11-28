import { Button } from "@legion/ui/components/button";
import { Count } from "@legion/ui/components/count";
import { NavRow } from "@legion/ui/components/nav";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { PinIcon } from "lucide-react";
import type { ReactNode } from "react";
import { navCommandName } from "@/commands/destinations";
import { HotkeyTooltip, LabelTooltip } from "@/commands/hotkey-tooltip";
import { useCommand } from "@/commands/use-command";
import { unreadRepliesLabel, usePinnedAgent } from "@/data/agent-pins";
import { ReadFailure } from "@/data/read-failure";
import type { AuthenticatedUser } from "@/data/session";
import { PageLink } from "@/navigation/page-link";
import { AgentLink, IssueLink, ProjectLink } from "@/parts/refs";
import { AgentName } from "@/upstream/widgets/agent-name";
import { FoldSection } from "./fold-section";
import { PeekButton } from "./peek-button";
import { CountRetry, RowCountMark } from "./row-count";

import {
  type SectionRead,
  type SidebarAgent,
  type SidebarData,
  type SidebarItem,
  useSidebarData,
} from "./sidebar-data";

function PinnedAgentRow({
  agent,
  onNavigate,
  replace,
}: {
  agent: SidebarAgent;
  onNavigate: (() => void) | undefined;
  replace: boolean;
}) {
  const { name, viewState, unpin } = usePinnedAgent(agent.sessionId);
  const unpinLabel = `Unpin ${name} from the sidebar`;
  return (
    <li className="group/unpin relative">
      <NavRow
        aria-current={agent.selected ? "page" : undefined}
        className={HOVER_BUTTON_ROOM}
        render={<AgentLink onClick={onNavigate} replace={replace} sessionId={agent.sessionId} />}
      >
        <LeadingSlot />
        <AgentName
          className="min-w-0 flex-1 truncate"
          kind="static"
          sessionId={agent.sessionId}
          storedTitle={undefined}
        />
        <span className={cn("flex shrink-0 items-center gap-2", FADE_UNDER.unpin)}>
          <Count title={unreadRepliesLabel(agent.unread)} value={agent.unread} />
          <span className={textVariants({ size: "caption", tone: "muted" })}>{viewState}</span>
        </span>
      </NavRow>
      <LabelTooltip label={unpinLabel} side="right">
        <Button
          aria-label={unpinLabel}
          aria-pressed
          className={shownOn("unpin")}
          onClick={unpin}
          size="icon-sm"
          variant="ghost"
        >
          <PinIcon aria-hidden className="fill-current" />
        </Button>
      </LabelTooltip>
    </li>
  );
}

/** The 16 px slot a row with no icon of its own keeps, so every label starts at one x (FR1). */
function LeadingSlot() {
  return <span aria-hidden className="size-4 shrink-0" />;
}

function ItemRows({
  items,
  onNavigate,
  kind,
}: {
  items: readonly SidebarItem[];
  onNavigate: (() => void) | undefined;
  kind: "issue" | "project";
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => (
        <li key={item.key}>
          <NavRow
            aria-current={item.current ? "page" : undefined}
            render={
              kind === "issue" ? (
                <IssueLink issueKey={item.key} onClick={onNavigate} />
              ) : (
                <ProjectLink onClick={onNavigate} project={item.key} />
              )
            }
          >
            <LeadingSlot />
            <span className={textVariants({ className: "shrink-0", weight: "medium" })}>
              {item.key}
            </span>
            <span className="truncate text-muted-foreground">{item.text}</span>
            <Count className="ml-auto" value={item.openAsks} />
          </NavRow>
        </li>
      ))}
    </ul>
  );
}

/**
 * A folded section of rows, drawn only once it has some: a section that shows and then leaves
 * would move every row under it. A failed read still says so, and keeps saying so while Retry runs.
 */
function SidebarSection<T>({
  children,
  heading,
  noun,
  read,
}: {
  children: (rows: readonly T[]) => ReactNode;
  heading: string;
  noun: string;
  read: SectionRead<T>;
}) {
  const { rows, fault } = read;
  if (fault !== undefined) {
    return (
      <FoldSection heading={heading}>
        <ReadFailure fault={fault} noun={noun} />
      </FoldSection>
    );
  }
  if (rows === undefined || rows.length === 0) return null;
  return <FoldSection heading={heading}>{children(rows)}</FoldSection>;
}

/** On a touch screen, which has no hover, a row's own button always shows, so the row leaves it
 *  room. */
const HOVER_BUTTON_ROOM = "pointer-coarse:pr-8";

/** A row's own button (Peek, Unpin) sits inside the row's fill at its right, in the box of what
 *  it covers, and shows on the row's hover or focus, so nothing moves. Each group's classes are
 *  written out whole so Tailwind finds them. */
const SHOWN_ON = {
  peek: "group-hover/peek:opacity-100 group-focus-within/peek:opacity-100",
  unpin: "group-hover/unpin:opacity-100 group-focus-within/unpin:opacity-100",
} as const;
/** What the button covers fades, not hides, so it stays in the row's name. */
const FADE_UNDER = {
  peek: "not-pointer-coarse:group-hover/peek:opacity-0 not-pointer-coarse:group-focus-within/peek:opacity-0",
  unpin:
    "not-pointer-coarse:group-hover/unpin:opacity-0 not-pointer-coarse:group-focus-within/unpin:opacity-0",
} as const;

function shownOn(group: keyof typeof SHOWN_ON): string {
  return cn("absolute top-0 right-0 opacity-0 pointer-coarse:opacity-100", SHOWN_ON[group]);
}

/** The sidebar's rows as `data` holds them; with `peek`, the Inbox row carries Peek. */
export function SidebarView({
  data,
  onNavigate,
  peek,
}: {
  data: SidebarData;
  onNavigate: (() => void) | undefined;
  peek: boolean;
}) {
  const peekable = useCommand("global.inbox-drawer")?.enabled === true && peek;
  return (
    <nav aria-label="Navigation" className="mt-2 flex flex-col gap-4">
      <ul className="flex flex-col gap-0.5">
        {data.destinations.map(({ name, label, icon: Icon, page, current, count }) => {
          const fault = count?.fault;
          // A failed count's Retry takes the box Peek would show in.
          const peekHere = peekable && name === "inbox" && fault === undefined;
          const row = (
            <NavRow
              aria-current={current ? "page" : undefined}
              className={peekHere ? HOVER_BUTTON_ROOM : undefined}
              render={<PageLink onClick={onNavigate} page={page} />}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{label}</span>
              <RowCountMark
                className={cn("ml-auto", peekHere ? FADE_UNDER.peek : null)}
                count={count}
              />
            </NavRow>
          );
          return (
            <li className={peekHere ? "group/peek relative" : fault && "relative"} key={name}>
              <HotkeyTooltip commandId={`global.${navCommandName(name)}`} side="right">
                {row}
              </HotkeyTooltip>
              {peekHere ? <PeekButton className={shownOn("peek")} tooltipSide="right" /> : null}
              {fault === undefined ? null : (
                <CountRetry
                  className="absolute top-0 right-0"
                  fault={fault}
                  noun={`the ${label} count`}
                />
              )}
            </li>
          );
        })}
      </ul>
      <SidebarSection heading="Pinned agents" noun="pinned agents" read={data.pinnedAgents}>
        {(agents) => (
          <ul className="flex flex-col gap-0.5">
            {agents.map((agent) => (
              <PinnedAgentRow
                agent={agent}
                key={agent.sessionId}
                onNavigate={onNavigate}
                replace={data.inLiveView}
              />
            ))}
          </ul>
        )}
      </SidebarSection>
      <SidebarSection heading="Pinned" noun="pinned issues" read={data.pinnedIssues}>
        {(items) => <ItemRows items={items} onNavigate={onNavigate} kind="issue" />}
      </SidebarSection>
      <SidebarSection heading="Projects" noun="projects" read={data.projects}>
        {(items) => <ItemRows items={items} kind="project" onNavigate={onNavigate} />}
      </SidebarSection>
    </nav>
  );
}

/** The sidebar: the nav table's destinations with their counts, then the pins. */
export function Sidebar({
  onNavigate,
  peek = false,
  user,
}: {
  onNavigate?: () => void;
  /** Draws Peek on the Inbox row; the narrow screen's header has its own. */
  peek?: boolean;
  user: AuthenticatedUser;
}) {
  return <SidebarView data={useSidebarData(user)} onNavigate={onNavigate} peek={peek} />;
}
