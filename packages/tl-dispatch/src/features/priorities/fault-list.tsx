import { ScrollBody } from "@legion/ui/components/scroll-body";
import type { ReactNode } from "react";

import { useUpstreamTableKeys } from "@/commands/upstream-table-keys";
import { FAULT_LISTINGS } from "@/data/priority-list";
import { IssuesTable } from "@/upstream/widgets/issues-table";

/** The columns each fault list opens with, as upstream's page opens them: the issue, its
 *  project, its status, who holds it and when it last changed. */
const FAULT_OPENS = ["key", "title", "status", "claim", "updated", "project"] as const;

/** Every column but Title and Claimed by is as wide as what it holds. */
const FAULT_WIDTHS = {
  key: { fit: true },
  project: { fit: true },
  status: { fit: true },
  updated: { fit: true },
} as const;

/** The checkbox, the key and Title stay at the left of a desktop's box. */
const FAULT_PINS = ["select", "key", "title"] as const;

/** Each list's own stored layout, its columns and their widths, upstream's to the letter: its
 *  titles wrap in up to eight lines and its status bar's names stand in a legend under it. */
const NO_PRIORITY_LAYOUT = {
  key: "priorities-no-priority",
  opens: FAULT_OPENS,
  pins: FAULT_PINS,
  widths: {
    ...FAULT_WIDTHS,
    claim: { leaves: 260, min: 107, size: 208 },
  },
  wrapTitles: true,
  statusLegend: true,
} as const;
const BACKLOG_LAYOUT = {
  key: "priorities-parked",
  opens: [...FAULT_OPENS.filter((id) => id !== "updated"), "advances", "moved"],
  pins: FAULT_PINS,
  widths: {
    ...FAULT_WIDTHS,
    claim: { leaves: 200, min: 107, size: 132 },
    advances: { fit: true, leaves: 200, most: 160 },
    moved: { fit: true, most: 96 },
  },
  wrapTitles: true,
  statusLegend: true,
} as const;

/** What each fault list is called, as its tab names it. */
export const FAULT_LABELS = {
  none: "Active under no priority",
  backlog: "Priority work in backlog or icebox",
} as const;

/**
 * One of the page's two faults, as upstream's Issues table draws it over the listing the server
 * narrows for it, under its own prefix in the address (`n.`, `k.`), with the keys every table is
 * walked with. The backlog-or-icebox list names the priority each issue stands under by its place
 * and title (`titles`).
 */
export function FaultList({
  fault,
  titles,
}: {
  fault: "none" | "backlog";
  titles: ReadonlyMap<string, string>;
}): ReactNode {
  useUpstreamTableKeys();
  return (
    <ScrollBody data-slot="fault-list">
      {fault === "none" ? (
        <IssuesTable
          empty="No issue is in flight under no priority."
          label={FAULT_LABELS.none}
          layout={NO_PRIORITY_LAYOUT}
          listing={FAULT_LISTINGS.none}
          stateKey="n"
        />
      ) : (
        <IssuesTable
          empty="No priority work is in backlog or icebox."
          label={FAULT_LABELS.backlog}
          layout={BACKLOG_LAYOUT}
          listing={FAULT_LISTINGS.backlog}
          priorityTitles={titles}
          stateKey="k"
        />
      )}
    </ScrollBody>
  );
}
