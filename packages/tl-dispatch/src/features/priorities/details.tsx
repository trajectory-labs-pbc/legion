import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import { type PriorityCounts, type PriorityRow, priorityCounts } from "@/data/priority";
import { PersonRef } from "@/parts/refs";
import { MD_VIEWPORT_QUERY, useMediaQuery } from "@/upstream/shell";

/** The three counts a row shows, each with the glyph of the statuses it counts. */
const COUNTS = [
  { key: "active", label: "Active", shape: { kind: "pie", level: 2 } },
  { key: "waiting", label: "Triage, todo", shape: { kind: "empty" } },
  { key: "parked", label: "Backlog, icebox", shape: { kind: "dashed" } },
] as const satisfies readonly {
  key: keyof PriorityCounts;
  label: string;
  shape: StateShape;
}[];

/** A count with its glyph; a count of 0 draws nothing. */
function CountGlyph({ label, shape, value }: { label: string; shape: StateShape; value: number }) {
  if (value === 0) return null;
  return (
    <span className="flex items-center gap-1">
      <StateGlyph label={label} shape={shape} />
      <Text className="tabular-nums" size="caption" tone="muted">
        {value}
      </Text>
    </span>
  );
}

/** The work under a priority as three counts, the active one first. */
export function WorkCounts({ row }: { row: PriorityRow }): ReactNode {
  const counts = priorityCounts(row);
  return COUNTS.map(({ key, label, shape }) => (
    <CountGlyph key={key} label={`${label}: ${counts[key]}`} shape={shape} value={counts[key]} />
  ));
}

/** The counts as one line of words, for a phone, where a chip each would fill three lines. */
function countWords(counts: PriorityCounts): string {
  return [
    `${counts.active} active`,
    `${counts.waiting} triage, todo`,
    `${counts.parked} backlog, icebox`,
    `${counts.closed} closed in 7 days`,
  ].join(" · ");
}

/** A priority's properties: the owner, the place and its counts (IV6). Below 768 px, where they
 *  are chips, the counts fold into one caption line under the chips. */
export function PriorityProperties({
  row,
  place,
  stacked = false,
}: {
  row: PriorityRow;
  place: number;
  stacked?: boolean;
}): ReactNode {
  const counts = priorityCounts(row);
  const newest = row.work.newest_event_at;
  const folded = !useMediaQuery(MD_VIEWPORT_QUERY) && !stacked;
  return (
    <>
      <PropertiesPanel stacked={stacked}>
        <Property label="Owner">
          {row.owner === "" ? null : <PersonRef login={row.owner} variant="chip" />}
        </Property>
        <Property label="Place">#{place}</Property>
        {folded
          ? null
          : COUNTS.map(({ key, label, shape }) => (
              <Property key={key} label={label}>
                <StateGlyph label={label} shape={shape} />
                <span className="tabular-nums">{counts[key]}</span>
              </Property>
            ))}
        {folded ? null : <Property label="Closed, 7 days">{counts.closed}</Property>}
        {newest === null ? null : (
          <Property label="Newest event">
            <Time now={new Date()} value={new Date(newest)} />
          </Property>
        )}
      </PropertiesPanel>
      {folded ? (
        <Text className="mt-2 tabular-nums" render={<p />} size="caption" tone="muted">
          {countWords(counts)}
        </Text>
      ) : null}
    </>
  );
}
