import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { HeaderTab } from "@legion/ui/blocks/view-header";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { listOutset } from "@legion/ui/lib/typography";
import { BotIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { AgentRowFacts } from "@/data/agents";
import {
  chosenWindowId,
  type MachineFacts,
  type MachineTmuxServer,
  serverKey,
  useMachine,
  windowChoice,
} from "@/data/machines";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { usePageParams, usePageSearch } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { PageFailure } from "@/parts/read-view";
import { MachineBreadcrumb } from "@/parts/refs";
import { HeaderButton } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";

import { MachineLogins } from "./logins";
import { MachineSessions } from "./sessions";
import { WindowDrawing } from "./window-drawing";

/** What the page says about what it cannot know: each session reports only its own pane and its
 *  own window, so the page names a machine with no session in tmux, a server's windows that hold
 *  no agent, how old the reports are, and a machine name a deployment chose. */
const NO_SESSION_REPORTS_IT = "No live session reports this machine, so there is nothing to draw.";
const NONE_IN_TMUX = "No session on this machine is in tmux, so there is no layout to draw.";
const WINDOWS_WITH_AGENTS =
  "This server shows only the windows that hold an agent: a window with no agent reports nothing.";
const DRAWING_STALE = "This drawing is stale: its oldest report is over three minutes old.";
const SHARED_NAME =
  "This machine name is one a deployment chose, not one host: its sessions report more than one directory.";

/** A machine's facts in the record's panel (IV6). */
function MachineProperties({ facts, now }: { facts: MachineFacts; now: Date }): ReactNode {
  const { grouping, age } = facts;
  return (
    <PropertiesPanel>
      <Property label="Sessions">{grouping.summary.sessions}</Property>
      <Property label="In a pane">{grouping.summary.inTmux}</Property>
      {grouping.servers.length === 0 ? null : (
        <Property label="tmux servers">{grouping.servers.length}</Property>
      )}
      {age === undefined ? null : (
        <Property label="Oldest report">
          <span data-testid="machine-drawing-age">
            <Time now={now} value={new Date(age.oldestSeen)} />
          </span>
        </Property>
      )}
    </PropertiesPanel>
  );
}

/** One tmux server: its windows as tabs, each a link that puts the window in the address, and
 *  the window picked drawn under them. An address naming another server's window, or none, draws
 *  this server's first window, so every server draws one. */
function ServerPart({
  host,
  server,
  picked,
  byId,
}: {
  host: string;
  server: MachineTmuxServer;
  picked: string;
  byId: ReadonlyMap<string, AgentRowFacts>;
}): ReactNode {
  const windows = server.sessions.flatMap((session) =>
    session.windows.map((window) => ({ sessionName: session.name, window }))
  );
  const chosen = chosenWindowId(picked, server.socket, server.serverPid);
  const drawn = windows.find((entry) => entry.window.windowId === chosen) ?? windows[0];
  return (
    <section
      aria-label={`tmux server ${server.socket}`}
      className="flex flex-col gap-3"
      data-server-pid={server.serverPid}
      data-socket={server.socket}
      data-testid="machine-server"
    >
      <div className="flex flex-col gap-1">
        <Heading className="font-mono wrap-anywhere" size="group">
          {server.socket}
          {server.showPid ? ` · pid ${server.serverPid}` : ""}
        </Heading>
        <Text render={<p />} size="caption" tone="muted">
          {WINDOWS_WITH_AGENTS}
        </Text>
      </div>
      <nav
        aria-label={`Windows of ${server.socket}`}
        className="scrollbar-none -mx-1 flex items-center gap-1 overflow-x-auto px-1 py-0.5"
        data-testid="window-strip"
      >
        {windows.map((entry) => (
          <HeaderTab
            aria-current={entry.window.windowId === drawn?.window.windowId ? "page" : undefined}
            className="whitespace-nowrap first:-ml-2"
            data-hit-area
            data-testid="window-pick"
            data-window={entry.window.windowId}
            key={entry.window.windowId}
            render={
              <PageLink
                page={routes.machines.machine}
                params={{ machine: host }}
                search={{
                  window: windowChoice(server.socket, server.serverPid, entry.window.windowId),
                }}
              />
            }
          >
            {entry.sessionName}:{entry.window.windowIndex} {entry.window.windowName}
          </HeaderTab>
        ))}
      </nav>
      {drawn === undefined ? null : <WindowDrawing byId={byId} window={drawn.window} />}
    </section>
  );
}

/** The machine's body: what the page cannot know, its tmux servers, its sessions and its logins. */
function MachineBody({
  host,
  facts,
  picked,
  now,
}: {
  host: string;
  facts: MachineFacts;
  picked: string;
  now: Date;
}): ReactNode {
  const { grouping, age, byId } = facts;
  return (
    <>
      {grouping.sharedName ? (
        <Text data-testid="machine-shared-name" render={<p />} tone="muted">
          {SHARED_NAME}
        </Text>
      ) : null}
      {age?.stale === true ? (
        <Text data-testid="machine-drawing-stale" render={<p />}>
          {DRAWING_STALE}
        </Text>
      ) : null}
      {grouping.summary.sessions === 0 ? (
        <Text data-testid="machine-unknown" render={<p />} tone="muted">
          {NO_SESSION_REPORTS_IT}
        </Text>
      ) : grouping.noneInTmux ? (
        <Text data-testid="machine-none-in-tmux" render={<p />} tone="muted">
          {NONE_IN_TMUX}
        </Text>
      ) : (
        grouping.servers.map((server) => (
          <ServerPart
            byId={byId}
            host={host}
            key={serverKey(server.socket, server.serverPid)}
            picked={picked}
            server={server}
          />
        ))
      )}
      {facts.sessions.length === 0 ? null : (
        <section aria-label="Sessions" className="flex flex-col gap-3">
          <Heading size="group">Sessions</Heading>
          <div className={listOutset}>
            <MachineSessions now={now} sessions={facts.sessions} />
          </div>
        </section>
      )}
      <MachineLogins host={host} now={now} />
    </>
  );
}

/**
 * `/machines/:machine`: one machine as a record, drawn from the agent registry alone. Its panel
 * holds its counts and how old its reports are; its body holds one part per tmux server, each
 * with its windows as tabs and the one picked drawn (`?window=`), then its sessions and its
 * machine logins. A machine no session names still has a page, which says so.
 */
export function MachinePage(): ReactNode {
  const { machine: host } = usePageParams(routes.machines.machine);
  const { window: picked = "" } = usePageSearch(routes.machines.machine);
  useDocumentTitle(`${host} · Machines · Dispatch`);
  const read = useMachine(host);
  if (read.state === "loading") return <RecordSkeleton label="Loading the machine" side="panel" />;
  // Upstream's link to the Agents page narrowed to this machine, offered even when no session
  // reports it, since an old address still names it. It is the header's ghost button, with the
  // Agents glyph, so it reads as a control (IV4).
  const header = (
    <RecordHeader
      breadcrumb={<MachineBreadcrumb name={host} />}
      end={
        <HeaderButton
          icon={BotIcon}
          label="Agents on this machine"
          render={<PageLink page={routes.agents.list} search={{ machine: host }} />}
        />
      }
    />
  );
  const now = new Date();
  return (
    <section
      aria-label={`Machine ${host}`}
      className="flex min-h-0 flex-1 flex-col"
      data-machine={host}
      data-testid="machine-page"
    >
      {read.state === "error" ? (
        <RecordView header={header}>
          <PageFailure fault={read} noun="the machine" one />
        </RecordView>
      ) : (
        <RecordView
          header={header}
          panel={<MachineProperties facts={read.data} now={now} />}
          title={host}
        >
          <MachineBody facts={read.data} host={host} now={now} picked={picked} />
        </RecordView>
      )}
    </section>
  );
}
