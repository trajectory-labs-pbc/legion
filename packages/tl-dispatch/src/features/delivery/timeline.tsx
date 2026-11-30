import { type BarPoint, BarSeries } from "@legion/ui/components/bar-series";
import { Text } from "@legion/ui/components/text";
import { Tooltip, TooltipContent, TooltipTrigger } from "@legion/ui/components/tooltip";
import { Fragment, type MouseEvent, type ReactNode, useId } from "react";

import type { DeliveryDay } from "@/data/delivery";
import { KeyTone, LEAST_BAR } from "./measures";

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
  if (day.deploys === 0) return { kind: "empty", label };
  return { kind: "neutral", label, value: day.deploys };
}

/** A day's merges, by repository, with the merged pull requests still waiting for production at
 *  its end. */
function mergeText(day: DeliveryDay): string {
  const rework = day.rework === 0 ? "" : `, ${day.rework} rework`;
  const repos =
    day.repos.length < 2 ? "" : ` (${day.repos.map(([repo, n]) => `${n} ${repo}`).join(", ")})`;
  return `${dayText(day.day)}: ${day.merges} merged${rework}${repos}; ${day.waiting} waiting for production at the day's end${day.partial ? " (so far)" : ""}`;
}

/** One merge on the timeline: its pull request and its value's colour, as a fill. */
export interface MergeMark {
  readonly id: string;
  readonly fill: string;
}

/** One value's merges a day, on a lane of its own: its key, its name, its colour's swatch and the
 *  merges of each day of the window. */
export interface MergeLane {
  readonly key: string;
  readonly label: string;
  readonly swatch: string;
  readonly marks: readonly (readonly MergeMark[])[];
}

/** A lane's merges on a day. */
function laneText(day: DeliveryDay, lane: MergeLane, at: number): string {
  const merges = lane.marks[at]?.length ?? 0;
  return `${dayText(day.day)}: ${lane.label}, ${merges} merged${day.partial ? " (so far)" : ""}`;
}

/** A column's width and the lane's height, in the units BarSeries draws in, so a day's merges
 *  stand under its deploys. */
const COLUMN = 10;
const HEIGHT = 28;

/**
 * Each day's merges as a column of marks, one a merge in its value's colour, as upstream drew each
 * merge in its colour: the column is as tall as the day's merges on the lane's largest day, and
 * never less than `LEAST_BAR` units, so one merge stays a mark. What waits for production at the
 * day's end (`waiting`) stands faint behind them. Each day's text is its tooltip, and the lane is
 * one image whose points are those texts.
 */
function MergeMarks({
  days,
  marks,
  waiting,
  texts,
  label,
}: {
  days: readonly DeliveryDay[];
  marks: readonly (readonly MergeMark[])[];
  waiting?: readonly number[];
  texts: readonly string[];
  label: string;
}): ReactNode {
  const labelsId = useId();
  const top = Math.max(1, ...marks.map((day) => day.length), ...(waiting ?? []));
  const unit = HEIGHT / top;
  return (
    <>
      <svg
        aria-describedby={labelsId}
        aria-label={label}
        className="block h-7 w-full"
        data-slot="merge-marks"
        preserveAspectRatio="none"
        role="img"
        viewBox={`0 0 ${days.length * COLUMN} ${HEIGHT}`}
      >
        {days.map((day, index) => {
          const x = index * COLUMN;
          const merged = marks[index] ?? [];
          const behind = waiting?.[index] ?? 0;
          const each = merged.length === 0 ? 0 : Math.max(unit, LEAST_BAR / merged.length);
          const tall = behind === 0 ? 0 : Math.max(behind * unit, LEAST_BAR);
          return (
            <Tooltip key={day.day}>
              <TooltipTrigger render={<g data-slot="merge-marks-day" />}>
                {/* The whole column takes the pointer, so a short column is as easy to hover. */}
                <rect className="fill-transparent" height={HEIGHT} width={COLUMN} x={x} y={0} />
                {merged.length === 0 && behind === 0 ? (
                  <rect
                    className="fill-track"
                    height={2}
                    width={COLUMN - 2}
                    x={x + 1}
                    y={HEIGHT - 2}
                  />
                ) : null}
                {behind === 0 ? null : (
                  <rect
                    className="fill-track"
                    height={tall}
                    width={COLUMN - 2}
                    x={x + 1}
                    y={HEIGHT - tall}
                  />
                )}
                {merged.map((mark, at) => (
                  <rect
                    className={mark.fill}
                    data-pr={mark.id}
                    data-slot="merge-mark"
                    // A unit between marks while they are tall enough to keep one.
                    height={each > 3 ? each - 1 : each}
                    key={mark.id}
                    width={COLUMN - 2}
                    x={x + 1}
                    y={HEIGHT - (at + 1) * each}
                  />
                ))}
              </TooltipTrigger>
              <TooltipContent>{texts[index]}</TooltipContent>
            </Tooltip>
          );
        })}
      </svg>
      <ul className="sr-only" data-slot="bar-series-labels" id={labelsId}>
        {days.map((day, index) => (
          <li key={day.day}>{texts[index]}</li>
        ))}
      </ul>
    </>
  );
}

/** The merged pull requests still waiting for production at a day's end, on a lane of their own
 *  while the merges are split into lanes. */
function waitingText(day: DeliveryDay): string {
  return `${dayText(day.day)}: ${day.waiting} waiting for production at the day's end${day.partial ? " (so far)" : ""}`;
}

/** A day with no merge in any lane, as the waiting lane draws it. */
const NO_MERGES: readonly MergeMark[] = [];

/**
 * The window's deploys and merges on one row of days, across the content's width, under one key
 * line: the merges' colours, the deploys' tone, the waiting tone and the daily target in words. A
 * lane of the deploys a day and a lane of the merges, with what still waits for production behind
 * them, each lane on its own largest day. The last day, while it is still running, is named Today
 * under its column, and drawn in the same tones as the rest.
 * Each day's tooltip says what upstream's timeline showed at its instants: the pull requests
 * shipped, the failed runs by their step, the merges by repository and the rework. A click on a
 * day's column narrows the window to that day, in place of upstream's drag. With swimlanes
 * (`lanes`), the merges split into one lane a value, each named with its colour, and what waits
 * for production takes a lane of its own under them. Each merge is a mark in its value's colour,
 * named by `mergeKey`.
 */
export function DeliveryTimeline({
  days,
  target,
  onDay,
  merges,
  mergeKey,
  lanes,
}: {
  days: readonly DeliveryDay[];
  /** Deploys a day. */
  target: number;
  /** A click on a day's column, in any lane, with the day. */
  onDay: (day: string) => void;
  /** Each day's merges. */
  merges: readonly (readonly MergeMark[])[];
  /** The key of the merges' colours. */
  mergeKey?: ReactNode;
  lanes?: readonly MergeLane[];
}): ReactNode {
  const first = days[0];
  const last = days.at(-1);
  // A column is the lane's nth point: the click names its day by the point it landed in.
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const columns = '[data-slot="bar-series-point"], [data-slot="merge-marks-day"]';
    const point = event.target.closest(columns);
    if (point === null) return;
    const points = [...event.currentTarget.querySelectorAll(columns)];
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
      <div
        className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1"
        data-slot="delivery-timeline-key"
      >
        {mergeKey}
        <Text
          className="flex flex-wrap items-center gap-x-3 gap-y-1"
          render={<p />}
          size="caption"
          tone="muted"
        >
          <KeyTone swatch="bg-faint-foreground">Deployed</KeyTone>
          <KeyTone swatch="bg-track">Waiting for production</KeyTone>
          <span>Target {count(target, "deploy")} a day</span>
        </Text>
      </div>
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
      {lanes === undefined ? (
        <>
          <Text size="caption" tone="muted">
            Merges
          </Text>
          {lane(
            <MergeMarks
              days={days}
              label="Merges and pull requests waiting for production, each day"
              marks={merges}
              texts={days.map(mergeText)}
              waiting={days.map((day) => day.waiting)}
            />
          )}
        </>
      ) : (
        <>
          {lanes.map((row) => (
            <Fragment key={row.key}>
              <Text className="max-w-40 truncate" size="caption" tone="muted">
                <KeyTone round swatch={row.swatch}>
                  {row.label}
                </KeyTone>
              </Text>
              {lane(
                <MergeMarks
                  days={days}
                  label={`Merges of ${row.label}, each day`}
                  marks={row.marks}
                  texts={days.map((day, at) => laneText(day, row, at))}
                />
              )}
            </Fragment>
          ))}
          <Text size="caption" tone="muted">
            Waiting
          </Text>
          {lane(
            <MergeMarks
              days={days}
              label="Pull requests waiting for production, each day"
              marks={days.map(() => NO_MERGES)}
              texts={days.map(waitingText)}
              waiting={days.map((day) => day.waiting)}
            />
          )}
        </>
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
              {last.partial ? "Today" : dayText(last.day)}
            </Text>
          )}
        </div>
      )}
    </div>
  );
}
