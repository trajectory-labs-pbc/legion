import { Count } from "@legion/ui/components/count";
import { NavRow } from "@legion/ui/components/nav";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type MouseEvent, type ReactNode, useContext } from "react";
import { navCommandName } from "@/commands/destinations";
import { HotkeyTooltip, LabelIconButton, LabelTooltip } from "@/commands/hotkey-tooltip";
import { PinnedIcon } from "@/commands/icons";
import { useCommand } from "@/commands/use-command";
import { unreadRepliesLabel, usePinnedAgent } from "@/data/agent-pins";
import { ReadFailure } from "@/data/read-failure";
import type { AuthenticatedUser } from "@/data/session";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { AgentWorkspaceNavigation, isPlainClick } from "@/upstream/shell";
import { AgentName } from "@/upstream/widgets/agent-name";
import { FoldSection } from "./fold-section";
import { PeekButton } from "./peek-button";
import { CountRetry, RowCountMark, retryableFaultOf } from "./row-count";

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
  const { name, unpin } = usePinnedAgent(agent.sessionId);
  const unpinLabel = `Unpin ${name} from the sidebar`;
  const workspace = useContext(AgentWorkspaceNavigation);
  // A plain click opens the agent in the workspace's active pane, as upstream's link does.
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (isPlainClick(event.nativeEvent) && workspace?.open(agent.sessionId, event.currentTarget)) {
      event.preventDefault();
    }
    onNavigate?.();
  };
  return (
    <li className="flex items-center gap-1">
      <NavRow
        aria-current={agent.selected ? "page" : undefined}
        className="min-w-0 flex-1"
        render={
          <PageLink
            onClick={open}
            page={routes.agents.live}
            params={{ sessionId: agent.sessionId }}
            replace={replace}
          />
        }
      >
        <AgentName
          className="min-w-0 flex-1 truncate"
          kind="static"
          sessionId={agent.sessionId}
          storedTitle={undefined}
        />
        <Count title={unreadRepliesLabel(agent.unread)} value={agent.unread} />
      </NavRow>
      <LabelIconButton aria-pressed label={unpinLabel} onClick={unpin} side="right" size="icon-xs">
        <PinnedIcon aria-hidden className="fill-current" />
      </LabelIconButton>
    </li>
  );
}

function IssueRows({
  items,
  onNavigate,
}: {
  items: readonly SidebarItem[];
  onNavigate: (() => void) | undefined;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => (
        <li key={item.key}>
          <NavRow
            aria-current={item.current ? "page" : undefined}
            render={
              <PageLink onClick={onNavigate} page={routes.issue.issue} params={{ key: item.key }} />
            }
          >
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
 * A project's row shows its name; its key, a second form of the name, is in the tooltip. A row whose
 * name another project's row also shows, or that has no name, shows the key in the row instead. A
 * row whose name is its key shows it once, with no tooltip.
 */
function ProjectRows({
  items,
  onNavigate,
}: {
  items: readonly SidebarItem[];
  onNavigate: (() => void) | undefined;
}) {
  // A nameless row shows its key, which another project can have as its name.
  const shown = items.map((item) => item.text || item.key);
  const repeated = new Set(shown.filter((text, index) => shown.indexOf(text) !== index));
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const keyPlace =
          item.text === item.key
            ? "none"
            : item.text === "" || repeated.has(item.text)
              ? "row"
              : "tooltip";
        return (
          <li key={item.key}>
            <LabelTooltip label={keyPlace === "tooltip" ? item.key : undefined} side="right">
              <NavRow
                aria-current={item.current ? "page" : undefined}
                render={
                  <PageLink
                    onClick={onNavigate}
                    page={routes.project.overview}
                    params={{ key: item.key }}
                  />
                }
              >
                {item.text === "" ? null : <span className="truncate">{item.text}</span>}
                {keyPlace === "row" ? (
                  <span className="shrink-0 text-muted-foreground">{item.key}</span>
                ) : null}
                <Count className="ml-auto" value={item.openAsks} />
              </NavRow>
            </LabelTooltip>
          </li>
        );
      })}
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

/** On a touch screen, which has no hover, Peek always shows beside the count. */
const PEEK_ROOM = "pointer-coarse:pr-9";

/** Peek takes the count's box on the row's hover or focus, so nothing moves. */
const PEEK_SHOWN =
  "absolute top-0 right-0 opacity-0 group-hover/peek:opacity-100 group-focus-within/peek:opacity-100 pointer-coarse:opacity-100";
/** Under Peek the count fades, not hides, so it stays in the row's name. */
const COUNT_UNDER_PEEK =
  "not-pointer-coarse:group-hover/peek:opacity-0 not-pointer-coarse:group-focus-within/peek:opacity-0";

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
          const fault = retryableFaultOf(count);
          // A failed count's Retry takes the box Peek would show in.
          const peekHere = peekable && name === "inbox" && fault === undefined;
          const row = (
            <NavRow
              aria-current={current ? "page" : undefined}
              className={peekHere ? PEEK_ROOM : undefined}
              render={<PageLink onClick={onNavigate} page={page} />}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{label}</span>
              <RowCountMark
                className={cn("ml-auto", peekHere ? COUNT_UNDER_PEEK : null)}
                count={count}
              />
            </NavRow>
          );
          return (
            <li className={peekHere ? "group/peek relative" : fault && "relative"} key={name}>
              <HotkeyTooltip commandId={`global.${navCommandName(name)}`} side="right">
                {row}
              </HotkeyTooltip>
              {peekHere ? <PeekButton className={PEEK_SHOWN} tooltipSide="right" /> : null}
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
      {data.workspaceLink ? (
        <NavRow render={<PageLink onClick={onNavigate} page={routes.agents.workspace} />}>
          Agent workspace
        </NavRow>
      ) : null}
      <SidebarSection heading="Pinned" noun="pinned issues" read={data.pinnedIssues}>
        {(items) => <IssueRows items={items} onNavigate={onNavigate} />}
      </SidebarSection>
      <SidebarSection heading="Projects" noun="projects" read={data.projects}>
        {(items) => <ProjectRows items={items} onNavigate={onNavigate} />}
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
