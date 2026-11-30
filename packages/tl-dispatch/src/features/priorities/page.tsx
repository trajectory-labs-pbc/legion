import { type ReactNode, useEffect, useMemo, useState } from "react";

import {
  type PrioritiesPageFacts,
  type PriorityView,
  readPriorityView,
  usePrioritiesPage,
  usePriorityWrites,
  writePriorityView,
} from "@/data/priority-list";
import { useAddressSearch } from "@/navigation/hooks";
import { SearchLink } from "@/navigation/page-link";
import { ReadView } from "@/parts/read-view";
import { ViewHeader, type ViewTab } from "@/parts/view-header";
import { usePriorityColumns } from "@/stores/priority-columns";
import { MD_VIEWPORT_QUERY, useDocumentTitle, useMediaQuery } from "@/upstream/shell";
import { FAULT_LABELS, FaultList } from "./fault-list";
import { NewPriorityButton, PrioritiesDisplay, PrioritiesSearch } from "./list-controls";
import { PriorityOrder } from "./order";
import type { RowPart } from "./row";

/** The page's three tabs, as the address names each (`?tab=`): the order itself, which an address
 *  naming none opens, and the two faults. */
type PrioritiesTab = "order" | "none" | "backlog";
const TAB = "tab";

/** Each tab's words, before its count. The first is not upstream's "Priorities": the title says
 *  that, and a tab never repeats it (FR3). On a phone the faults' words are shorter. */
const TAB_LABELS: Record<PrioritiesTab, { wide: string; narrow: string }> = {
  order: { wide: "Order", narrow: "Order" },
  none: { wide: FAULT_LABELS.none, narrow: "No priority" },
  backlog: { wide: FAULT_LABELS.backlog, narrow: "Backlog, icebox" },
};

const isTab = (value: string): value is PrioritiesTab => Object.hasOwn(TAB_LABELS, value);

/** The parts a row opens with: all but what closed in the last 7 days, as upstream's columns. */
const OPENS: readonly RowPart[] = [
  "description",
  "in-flight",
  "waiting",
  "backlog",
  "owner",
  "newest",
];

/** The parts each row shows: what it opens with, and each the reader showed or hid. */
function useShownParts(): {
  shown: ReadonlySet<RowPart>;
  show: (part: RowPart, on: boolean) => void;
} {
  const { shown: kept, show } = usePriorityColumns();
  const shown = useMemo(() => {
    const parts = new Set<RowPart>(OPENS);
    for (const [id, on] of Object.entries(kept)) {
      const part = ALL_PARTS.find((one) => one === id);
      if (part === undefined) continue;
      if (on) parts.add(part);
      else parts.delete(part);
    }
    return parts;
  }, [kept]);
  return { shown, show };
}

const ALL_PARTS: readonly RowPart[] = [...OPENS, "closed"];

/** The one text a row's peek writes: its description. A title is written on its own page. */
const ROW_TEXTS = ["description"] as const;
const NONE: readonly string[] = [];

/**
 * `/priorities`: the priorities in their one order, and the two faults, each on a tab of its own
 * that reads its count and writes `?tab=`. The order's view (its sort and search) is in the address
 * under `p.`, as upstream's table keeps it, and a priority opens in a peek (`?item=`). A person
 * adds a priority, drags the order and writes a description; every other reader reads them.
 */
export function PrioritiesPage(): ReactNode {
  useDocumentTitle("Priorities · Dispatch");
  const read = usePrioritiesPage();
  const [params, write] = useAddressSearch();
  const wide = useMediaQuery(MD_VIEWPORT_QUERY);
  const asked = params.get(TAB);
  const tab: PrioritiesTab = asked !== null && isTab(asked) ? asked : "order";
  // A tab the page does not have, such as an older name of one, leaves the address over its
  // entry, every other key as it was.
  const unknown = asked !== null && asked !== tab;
  useEffect(() => {
    if (!unknown) return;
    const next = new URLSearchParams(params);
    next.delete(TAB);
    write(next);
  }, [unknown, params, write]);
  const view = readPriorityView(params);
  const setView = (next: PriorityView) => write(writePriorityView(params, next));
  const { shown, show } = useShownParts();
  const [adding, setAdding] = useState(false);
  const facts = read.state === "ready" ? read.data : undefined;
  const item = params.get("item") ?? undefined;
  const peeked = tab === "order" ? facts?.items.find((one) => one.priority.id === item) : undefined;
  // The peek's editor is the one description drawn: its refused writes are the page's to settle
  // with the reader, and every other one stays on the shell's line until its peek opens.
  const writes = usePriorityWrites(peeked === undefined ? NONE : [peeked.priority.id], ROW_TEXTS);
  const tabs: readonly ViewTab[] = (["order", "none", "backlog"] as const).map((id) => {
    const next = new URLSearchParams(params);
    next.set(TAB, id);
    return {
      label: wide ? TAB_LABELS[id].wide : TAB_LABELS[id].narrow,
      link: <SearchLink search={next} />,
      current: tab === id,
      count: facts === undefined ? undefined : countOf(facts, id),
    };
  });
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        end={
          tab === "order" && facts !== undefined ? (
            <>
              <PrioritiesSearch
                onChange={(search) => setView({ ...view, search })}
                value={view.search}
              />
              <PrioritiesDisplay onShow={show} onView={setView} shown={shown} view={view} />
              {writes.canWrite ? <NewPriorityButton onClick={() => setAdding(true)} /> : null}
            </>
          ) : undefined
        }
        tabs={tabs}
        tabsBelow={!wide}
        title="Priorities"
      />
      {tab === "order" ? (
        <ReadView isEmpty={() => false} noun="the priorities" read={read}>
          {(data) => (
            <PriorityOrder
              adding={adding}
              facts={data}
              onAdding={setAdding}
              shown={shown}
              view={view}
              writes={writes}
            />
          )}
        </ReadView>
      ) : (
        <FaultTab fault={tab} facts={facts} />
      )}
    </section>
  );
}

/** A tab's count: the priorities, or a fault's issues. */
function countOf(facts: PrioritiesPageFacts, tab: PrioritiesTab): number {
  if (tab === "none") return facts.noPriority;
  if (tab === "backlog") return facts.parked;
  return facts.items.length;
}

/** A fault's list, which names each priority by its place and title once the priorities read. */
function FaultTab({
  fault,
  facts,
}: {
  fault: "none" | "backlog";
  facts: PrioritiesPageFacts | undefined;
}): ReactNode {
  const titles = useMemo(
    () => new Map((facts?.items ?? []).map((one) => [one.priority.id, one.priority.title])),
    [facts?.items]
  );
  return <FaultList fault={fault} titles={titles} />;
}

export { PriorityPage } from "./priority-page";
