import { type BarPoint, BarSeries } from "@legion/ui/components/bar-series";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

import type { DeliveryDay } from "@/data/delivery";
import { judged } from "./measures";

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

/** A day's deploys on the daily target, with the pull requests they shipped and the runs that
 *  failed, each by the step that failed first. */
function deployPoint(day: DeliveryDay, target: number): BarPoint {
  const steps = [...new Set(day.failed.map((run) => run.step))];
  const failed =
    day.failed.length === 0
      ? ""
      : `; ${count(day.failed.length, "run")} failed: ${steps.join(", ")}`;
  const label = `${dayText(day.day)}: ${count(day.deploys, "deploy")}, target ${target}, ${count(day.shipped, "pull request")} shipped${failed}${day.partial ? " (so far)" : ""}`;
  return {
    kind: judged(day.deploys, target, true),
    label,
    partial: day.partial,
    value: day.deploys,
  };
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
 * The window's deploys and merges on one row of days, across the content's width: a lane of the
 * deploys a day on the daily target, met or missed, and a lane of the merges, with what still
 * waits for production behind them. Each day's tooltip says what upstream's timeline showed at
 * its instants: the pull requests shipped, the failed runs by their step, the merges by
 * repository and the rework.
 */
export function DeliveryTimeline({
  days,
  target,
}: {
  days: readonly DeliveryDay[];
  /** Deploys a day. */
  target: number;
}): ReactNode {
  const first = days[0];
  const last = days.at(-1);
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
      <Text size="caption" tone="muted">
        Deploys
      </Text>
      <BarSeries
        floor={Math.max(1, target)}
        label="Deploys and failed runs, each day"
        points={days.map((day) => deployPoint(day, target))}
        target={target}
      />
      <Text size="caption" tone="muted">
        Merges
      </Text>
      <BarSeries
        floor={1}
        label="Merges and pull requests waiting for production, each day"
        points={days.map(mergePoint)}
      />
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
