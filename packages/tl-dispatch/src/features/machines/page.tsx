import { ListView } from "@legion/ui/blocks/list-view";
import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { EmptyState } from "@legion/ui/blocks/states";
import { Time } from "@legion/ui/components/time";
import { ServerIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { type MachineRowFacts, useMachine, useMachines } from "@/data/machines";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { ReadView } from "@/parts/read-view";
import { Peek, useRecordList } from "@/parts/record-list";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";

import { MachineMark, MachineRow } from "./row";
import { MachineSessions } from "./sessions";

export { MachinePage } from "./machine-page";

/** A machine in a peek over the list (IV3): its counts, then its sessions, and the way to its
 *  page. Upstream offers no copy of a machine, so the bar holds none. */
function MachinePeek({ machine, now }: { machine: MachineRowFacts; now: Date }): ReactNode {
  const read = useMachine(machine.host);
  return (
    <Peek
      context="Machine"
      label={`Peek: ${machine.host}`}
      leading={<MachineMark machine={machine} />}
      open={{ label: "Open machine" }}
      properties={
        <PropertiesPanel stacked>
          <Property label="Sessions">{machine.sessions}</Property>
          <Property label="In a pane">{machine.inTmux}</Property>
          {machine.lastActivity.getTime() === 0 ? null : (
            <Property label="Newest activity">
              <Time now={now} value={machine.lastActivity} />
            </Property>
          )}
        </PropertiesPanel>
      }
      testId="machine-peek"
      title={machine.host}
    >
      {/* A titled list in the pane: its rows reach the pane's edges, their glyphs on the text's (IV2). */}
      <ReadView kind="section" noun="the sessions" read={read}>
        {(facts) => <MachineSessions now={now} sessions={facts.sessions} />}
      </ReadView>
    </Peek>
  );
}

/** The machines as one list, with one highlight for the pointer and the keys, and the peek. */
function MachineList({ rows, item }: { rows: readonly MachineRowFacts[]; item?: string }) {
  const navigate = usePageNavigate();
  const peekRow = rows.find((row) => row.host === item);
  const peeked = peekRow?.host;
  const [now] = useState(() => new Date());
  const { highlighted, highlight } = useRecordList({
    ids: rows.map((row) => row.host),
    peeked,
    onOpen: (host) => navigate(routes.machines.machine, { params: { machine: host } }),
    onPeek: (host) =>
      navigate(routes.machines.list, {
        search: host === undefined ? {} : { item: host },
        replace: true,
      }),
  });
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <ListView
          aria-label="Machines"
          groups={[
            {
              key: "machines",
              rows: rows.map((machine) => ({
                key: machine.host,
                node: (
                  <MachineRow
                    current={machine.host === peeked}
                    highlighted={machine.host === highlighted}
                    machine={machine}
                    now={now}
                    onHighlight={highlight}
                  />
                ),
              })),
            },
          ]}
        />
      </div>
      {peekRow === undefined ? null : <MachinePeek machine={peekRow} now={now} />}
    </div>
  );
}

/**
 * `/machines`: every machine a live session names, by name, as one-line rows (its state, its
 * name, its session counts and its newest activity). It walks and opens as every list does
 * (LR3, LR4): `j` and `k` move the highlight, Enter opens the machine, Space peeks in `?item=`.
 * Only a list whose last read succeeded says that nobody is connected.
 */
export function MachinesPage(): ReactNode {
  useDocumentTitle("Machines · Dispatch");
  const read = useMachines();
  const { item } = usePageSearch(routes.machines.list);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader count={read.state === "ready" ? read.data.length : undefined} title="Machines" />
      <ReadView
        empty={
          <EmptyState
            description="No agent is connected, so no machine is listed."
            icon={<ServerIcon />}
            title="No machines"
          />
        }
        isEmpty={(rows) =>
          rows.length === 0 && read.state === "ready" && read.refreshError === undefined
        }
        noun="the machines"
        read={read}
      >
        {(rows) => <MachineList item={item} rows={rows} />}
      </ReadView>
    </section>
  );
}
