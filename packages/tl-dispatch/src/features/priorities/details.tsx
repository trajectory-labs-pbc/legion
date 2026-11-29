import { ListView } from "@legion/ui/blocks/list-view";
import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Heading } from "@legion/ui/components/heading";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import {
  type PriorityCounts,
  type PriorityRow,
  priorityCounts,
  usePriorityIssues,
} from "@/data/priority";
import { IssueRow, useKeyColumn } from "@/parts/issue-row";
import { Markdown } from "@/parts/markdown";
import { ReadView } from "@/parts/read-view";
import { Peek } from "@/parts/record-list";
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

/**
 * A priority's description, then the issues that advance it, a titled `ListView` on the same
 * measure, its rows pulled out by the gutter (IV2). Its blocks are the text box's own, so the
 * record page and the peek each place them; the list reads as a section (ES4, ES6).
 */
export function PriorityBody({ row }: { row: PriorityRow }): ReactNode {
  const issues = usePriorityIssues(row.id);
  // One key column, as wide as the longest key, so the titles line up (LR2).
  const { listRef, keyWidth } = useKeyColumn(
    issues.state === "ready" ? issues.data.map((issue) => issue.key) : []
  );
  return (
    <>
      {row.description.trim() === "" ? (
        <Text render={<p />} tone="muted">
          No description.
        </Text>
      ) : (
        <Markdown markdown={row.description} size="reading" />
      )}
      <section aria-label="Work" className="flex flex-col gap-3">
        <Heading size="group">Work</Heading>
        <ReadView
          empty={
            <Text render={<p />} tone="muted">
              No issue advances this priority.
            </Text>
          }
          isEmpty={(rows) => rows.length === 0}
          kind="section"
          noun="the work"
          read={issues}
        >
          {(rows) => (
            <div ref={listRef}>
              <ListView
                aria-label="Issues"
                groups={[
                  {
                    key: "work",
                    rows: rows.map((issue) => ({
                      key: issue.key,
                      node: <IssueRow issue={issue} keyWidth={keyWidth} />,
                    })),
                  },
                ]}
              />
            </div>
          )}
        </ReadView>
      </section>
    </>
  );
}

/** The priority in a peek over the list (IV3): its kind in the bar, Open priority at the foot. */
export function PriorityPeek({ row, place }: { row: PriorityRow; place: number }): ReactNode {
  return (
    <Peek
      context="Priority"
      open={{ label: "Open priority" }}
      properties={<PriorityProperties place={place} row={row} stacked />}
      title={row.title}
    >
      <PriorityBody row={row} />
    </Peek>
  );
}
