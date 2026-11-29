import { type BarPoint, BarSeries } from "@legion/ui/components/bar-series";
import { Text } from "@legion/ui/components/text";
import type { MouseEvent, ReactNode } from "react";

import type { DeliveryDay } from "@/data/delivery";
import { LEAST_BAR } from "./measures";

const DAY_TEXT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** A UTC day as a reader names it: "Nov 27". */
function dayText(day: string): string {
  return DAY_TEXT.format(new Date(`${day}T00:00:00Z`));
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A day's deploys, with the pull requests they shipped and the runs that failed, each by the
 *  step that failed first. A day with none is the empty stub. */
function deployPoint(day: DeliveryDay, target: number): BarPoint {
  const steps = [...new Set(day.failed.map((run) => run.step))];
  const failed =
    day.failed.length === 0
      ? ""
      : `; ${count(day.failed.length, "run")} failed: ${steps.join(", ")}`;
  const label = `${dayText(day.day)}: ${count(day.deploys, "deploy")}, target ${target}, ${count(day.shipped, "pull request")} shipped${failed}${day.partial ? " (so far)" : ""}`;
  if (day.deploys === 0) return { kind: "empty", label, partial: day.partial };
  return { kind: "neutral", label, partial: day.partial, value: day.deploys };
}

/** One tone of the chart's key: its swatch, then its word. */
function KeyTone({ swatch, children }: { swatch: string; children: ReactNode }): ReactNode {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`size-2 shrink-0 ${swatch}`} />
      {children}
    </span>
  );
}

/** A day's merges, by repository, with the merged pull requests still waiting for production at
 *  its end drawn faint behind them. */
function mergePoint(day: DeliveryDay): BarPoint {
  const rework = day.rework === 0 ? "" : `, ${day.rework} rework`;
  const repos =
    day.repos.length < 2 ? "" : ` (${day.repos.map(([repo, n]) => `${n} ${repo}`).join(", ")})`;
  const label = `${dayText(day.day)}: ${day.merges} merged${rework}${repos}; ${day.waiting} waiting for production at the day's end${day.partial ? " (so far)" : ""}`;
  if (day.merges === 0 && day.waiting === 0) return { kind: "empty", label, partial: day.partial };
  return {
    kind: "neutral",
    label,
    partial: day.partial,
    value: day.merges,
    behind: day.waiting === 0 ? undefined : { value: day.waiting, kind: "neutral" },
  };
}

/**
 * The window's deploys and merges on one row of days, across the content's width, under a key of
 * its tones, today's pale bar among them, and the daily target in words: a lane of the deploys a day and a lane of the
 * merges, with what still waits for production behind them, each lane on its own largest day.
 * Each day's tooltip says what upstream's timeline showed at its instants: the pull requests
 * shipped, the failed runs by their step, the merges by repository and the rework. A click on a
 * day's column narrows the window to that day, in place of upstream's drag.
 */
export function DeliveryTimeline({
  days,
  target,
  onDay,
}: {
  days: readonly DeliveryDay[];
  /** Deploys a day. */
  target: number;
  /** A click on a day's column, in either lane, with the day. */
  onDay: (day: string) => void;
}): ReactNode {
  const first = days[0];
  const last = days.at(-1);
  // A column is the lane's nth point: the click names its day by the point it landed in.
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const point = event.target.closest('[data-slot="bar-series-point"]');
    if (point === null) return;
    const points = [...event.currentTarget.querySelectorAll('[data-slot="bar-series-point"]')];
    const day = days[points.indexOf(point)];
    if (day !== undefined) onDay(day.day);
  };
  const lane = (series: ReactNode) => (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a pointer's shortcut to one day; the keyboard sets the same window in the header's custom range.
    // biome-ignore lint/a11y/noStaticElementInteractions: as above, the lane is a chart, not a control.
    <div onClick={pick}>{series}</div>
  );
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
      <Text
        className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1"
        data-slot="delivery-timeline-key"
        render={<p />}
        size="caption"
        tone="muted"
      >
        <KeyTone swatch="bg-faint-foreground">Deployed or merged</KeyTone>
        <KeyTone swatch="bg-track">Waiting for production</KeyTone>
        {/* BarSeries fades the day still running to 40 %, as upstream's partial bar. */}
        <KeyTone swatch="bg-faint-foreground opacity-40">Pale: today, so far</KeyTone>
        <span>Target {count(target, "deploy")} a day</span>
      </Text>
      <Text size="caption" tone="muted">
        Deploys
      </Text>
      {lane(
        <BarSeries
          floor={1}
          label="Deploys and failed runs, each day"
          least={LEAST_BAR}
          points={days.map((day) => deployPoint(day, target))}
        />
      )}
      <Text size="caption" tone="muted">
        Merges
      </Text>
      {lane(
        <BarSeries
          floor={1}
          label="Merges and pull requests waiting for production, each day"
          least={LEAST_BAR}
          points={days.map(mergePoint)}
        />
      )}
      {first === undefined || last === undefined ? null : (
        <div
          aria-hidden
          className="col-start-2 flex justify-between"
          data-slot="delivery-timeline-days"
        >
          <Text className="tabular-nums" size="caption" tone="muted">
            {dayText(first.day)}
          </Text>
          {last === first ? null : (
            <Text className="tabular-nums" size="caption" tone="muted">
              {dayText(last.day)}
            </Text>
          )}
        </div>
      )}
    </div>
  );
}
