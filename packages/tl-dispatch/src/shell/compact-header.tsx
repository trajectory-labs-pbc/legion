import { NavRow, NavSurface } from "@legion/ui/components/nav";
import { LabelIconButton } from "@/commands/hotkey-tooltip";
import { NavigationPanelIcon } from "@/commands/icons";
import { ReadFailure } from "@/data/read-failure";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { AgentsButton } from "./agents-button";
import { AppName } from "./app-name";
import { useInboxRowCount } from "./inbox-count";
import { PeekButton } from "./peek-button";
import { RowCountMark, retryableFaultOf } from "./row-count";
import { useAgentsRowCount } from "./sidebar-data";
import type { AgentColumn } from "./use-shell-layout";

/**
 * The narrow screen's top bar, one 44 px row: the name, the Inbox and unread agents, and the menu.
 * A failed Inbox count says so on a line below it, since the row has no room for the sentence;
 * a refused one draws nothing. In the agents' workspace it also opens the open agents' sheet.
 */
export function CompactHeader({
  agents,
  navigationOpen,
  onInbox,
  onOpenNavigation,
}: {
  /** The open agents, in the workspace only. */
  agents?: AgentColumn;
  navigationOpen: boolean;
  onInbox: boolean;
  onOpenNavigation: () => void;
}) {
  const inboxCount = useInboxRowCount();
  const agentsCount = useAgentsRowCount();
  const inboxFault = retryableFaultOf(inboxCount);
  return (
    <>
      <NavSurface className="flex h-bar shrink-0 items-center gap-1 px-2" render={<header />}>
        {/* On a phone the Inbox link, which goes to the same page, leaves room for the row. */}
        <AppName className="max-sm:hidden" />
        <NavRow
          aria-current={onInbox ? "page" : undefined}
          className="shrink-0"
          render={<PageLink page={routes.inbox.home} />}
          title={inboxCount.label}
        >
          Inbox
          <RowCountMark count={inboxCount} />
        </NavRow>
        {(agentsCount.count ?? 0) === 0 ? null : (
          <NavRow
            className="shrink-0"
            render={<PageLink page={routes.agents.list} />}
            title={agentsCount.label}
          >
            Agents
            <RowCountMark count={agentsCount} />
          </NavRow>
        )}
        <div className="ml-auto flex items-center gap-1">
          {onInbox ? null : <PeekButton />}
          {agents === undefined ? null : <AgentsButton agents={agents} />}
          <LabelIconButton
            aria-expanded={navigationOpen}
            label="Menu"
            onClick={onOpenNavigation}
            side="bottom"
          >
            <NavigationPanelIcon aria-hidden />
          </LabelIconButton>
        </div>
      </NavSurface>
      {inboxFault === undefined ? null : (
        <NavSurface className="px-2 pb-1" render={<div />}>
          <ReadFailure fault={inboxFault} noun="the Inbox count" />
        </NavSurface>
      )}
    </>
  );
}
