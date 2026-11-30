import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { isDeliveryNotConfigured } from "@/upstream/api";
import type {
  DeliveryPipelineResponse,
  DeliveryRun,
  DeliveryTimelineWithMeasures,
} from "@/upstream/contract";
import { useSettled } from "@/upstream/data-hooks";
import { useLiveSocketState } from "@/upstream/live";
import {
  customRange,
  DEFAULT_WINDOW_PRESET,
  type DeliveryFreshness,
  type FreshnessRow,
  hasMalformedWindowParams,
  liveWindow,
  readWindow,
  sourceFreshness,
  utcDate,
  type WaitingMerge,
  type WindowChoice,
  waitingSeries,
} from "@/upstream/logic/delivery";
import { deliveryPipelineQuery, deliveryTimelineQuery } from "@/upstream/queries";
import { deliveryFilters, timelineFilterQuery } from "./delivery-filters";
import { type Read, useRead } from "./read";

// Both reads are upstream's live views under its keys: the page's one socket keeps them current.

export type {
  DeliveryLeadTimeTiming,
  DeliveryPipelineResponse,
  DeliveryPR,
  DeliveryRun,
  DeliveryTimelineWithMeasures,
  DeliveryTiming,
} from "@/upstream/contract";
export {
  customRange,
  type DeliveryFreshness,
  type FreshnessRow,
  PRESET_LABELS,
  utcDate,
  WINDOW_PRESETS,
  type WindowChoice,
  type WindowPreset,
} from "@/upstream/logic/delivery";
export { isDeliveryNotConfigured };

/** The window the address names, as upstream reads it: a valid `from` and `to` together, else
 *  the `window` preset, else the 28 days. */
export function deliveryWindow(search: string): WindowChoice {
  return readWindow(new URLSearchParams(search));
}

/** Whether the address names a window upstream cannot read: a `from` or a `to` without the other
 *  or not a range, or a `window` that is no preset. */
export function windowMalformed(search: string): boolean {
  return hasMalformedWindowParams(new URLSearchParams(search));
}

/** The address's search keys for a window, as upstream writes them: `from` and `to` for a custom
 *  range, `window` for a preset, and none for the 28 days. */
export function windowSearch(choice: WindowChoice): {
  window?: string;
  from?: string;
  to?: string;
} {
  if (choice.kind === "custom") return { from: choice.from, to: choice.to };
  return choice.preset === DEFAULT_WINDOW_PRESET ? {} : { window: choice.preset };
}

/** The last UTC day a window's exclusive end `to` holds any of, as a date input's value: the
 *  day before a midnight end, else the day the end falls in, as the server's days end. */
export function windowLastDay(to: string): string {
  return utcDate(new Date(Date.parse(to) - 1).toISOString());
}

/** The window of one whole UTC day, `YYYY-MM-DD`; null for a value that is not a date. */
export function dayWindow(day: string): WindowChoice | null {
  const range = customRange(day, day);
  return "refused" in range ? null : { kind: "custom", ...range };
}

/** How long the search waits after the last keystroke before Dispatch is asked again, as
 *  upstream's page waits. */
const SEARCH_SETTLES_MS = 250;

const timelineQuery = (search: string, settled: string) =>
  deliveryTimelineQuery({
    kind: "timeline",
    window: liveWindow(deliveryWindow(search)),
    query: timelineFilterQuery(deliveryFilters(search), settled),
  });

const pipelineQuery = (at: string | undefined) =>
  deliveryPipelineQuery(at === undefined ? { kind: "pipeline" } : { kind: "pipeline", at });

/** The timeline of the window the address names (`window`, or `from` and `to`), narrowed by its
 *  facets and, once the typing rests, its search, with when Dispatch last answered it. While a
 *  new filter waits for its answer, the last one stays. */
export function useDeliveryTimeline(search: string): {
  read: Read<DeliveryTimelineWithMeasures>;
  answeredAt: number;
} {
  const settled = useSettled(deliveryFilters(search).search.trim(), SEARCH_SETTLES_MS);
  const query = timelineQuery(search, settled);
  return { read: useRead(query), answeredAt: useAnsweredAt(query.queryKey) };
}

/** When the read under `queryKey` was last answered, in epoch milliseconds, as upstream keeps it:
 *  a live view the socket refreshes reports no update time of its own, so the last one stays. */
function useAnsweredAt(queryKey: QueryKey): number {
  const at = useQueryClient().getQueryState(queryKey)?.dataUpdatedAt ?? 0;
  const kept = useRef(0);
  if (at > 0) kept.current = at;
  return kept.current;
}

/** When Dispatch last answered the Pipeline at `at`. */
export function usePipelineAnsweredAt(at: string | undefined): number {
  return useAnsweredAt(pipelineQuery(at).queryKey);
}

/** How a source's row reads: `stale` where upstream's rule makes it red for a cause (a failed
 *  check, no check for three passes, Dispatch's stale verdict, the live connection lost, pull
 *  requests GitHub no longer gives), `unchecked` where it is red only because no check is recorded
 *  yet and nothing failed, else `current`. */
export type SourceState = "stale" | "unchecked" | "current";

export type SourceRow = FreshnessRow & { readonly state: SourceState };

/** Whether `name` has no check recorded and no failure, in the verdict the rows were read from. */
function neverChecked(name: FreshnessRow["name"], freshness: DeliveryFreshness): boolean {
  if (name === "prs" || name === "runs" || name === "ci") {
    return freshness.last_reconcile_at === null && freshness.last_error === null;
  }
  return name === "events" && freshness.last_event_at === null;
}

/** Each source's freshness row, as upstream's rule gives it from the body's `freshness`, the time
 *  the page was answered and the page's live socket, again each second so the ages move, with
 *  its state. */
export function useSourceFreshness(freshness: DeliveryFreshness, readAtMs: number): SourceRow[] {
  const live = useLiveSocketState();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const verdict = live.verdict?.freshness ?? freshness;
  const stale = new Set<string>(live.verdict?.stale ?? []);
  return sourceFreshness(freshness, now, readAtMs, live).map((row) => ({
    ...row,
    state: !row.red
      ? "current"
      : neverChecked(row.name, verdict) && !stale.has(row.name)
        ? "unchecked"
        : "stale",
  }));
}

/** How a deploy run ended: it failed (a job failed, or production refused it), it reached
 *  production, it is still running, or it stopped short of production another way. */
export type RunOutcome = "failed" | "deployed" | "running" | "stopped";

export function runOutcome(run: DeliveryRun): RunOutcome {
  if ((run.failed_jobs ?? []).length > 0 || run.production?.conclusion === "failure") {
    return "failed";
  }
  if (run.production?.conclusion === "success") return "deployed";
  return run.completed_at === null ? "running" : "stopped";
}

/** The window's runs, the failed ones first, each part newest first. */
export function runsFailedFirst(data: DeliveryTimelineWithMeasures): DeliveryRun[] {
  const failed = (run: DeliveryRun) => (runOutcome(run) === "failed" ? 0 : 1);
  return [...(data.runs ?? [])].sort(
    (a, b) => failed(a) - failed(b) || b.started_at.localeCompare(a.started_at)
  );
}

/** The Pipeline's measures, at the day `at` pins, else now. */
export function usePipeline(at: string | undefined): Read<DeliveryPipelineResponse> {
  return useRead(pipelineQuery(at));
}

/** A failed run of a day, by the step that failed first. */
export interface FailedRun {
  id: number;
  step: string;
}

/** One UTC day of the window, as the timeline draws it: the days of the measures' day series. */
export interface DeliveryDay {
  /** `YYYY-MM-DD`, in UTC. */
  day: string;
  /** The window covers only part of the day. */
  partial: boolean;
  /** Runs that started that day and reached production, as the Deploys card counts them. */
  deploys: number;
  /** The pull requests the day's successful deploys shipped. */
  shipped: number;
  /** Runs that started that day and failed: a failed job, or production refused. */
  failed: FailedRun[];
  merges: number;
  /** The day's merges that rework earlier work. */
  rework: number;
  /** The day's merges by repository, busiest first. */
  repos: [string, number][];
  /** Merged pull requests not yet in production at the day's end, or the window's. */
  waiting: number;
}

const DAY_MS = 86_400_000;
const utcDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);

/**
 * The window's days, oldest first, with what upstream's timeline drew at its instants: each run
 * that started that day, deployed or failed (with the step that failed first, as upstream's
 * tooltip names it), the merges by repository, and upstream's waiting line read at the day's end.
 */
export function deliveryDays(data: DeliveryTimelineWithMeasures): DeliveryDay[] {
  const prs = data.prs ?? [];
  const days = (data.measures.measures.daily ?? []).map(
    (point): DeliveryDay => ({
      day: point.day,
      partial: point.partial,
      deploys: point.deploys,
      shipped: 0,
      failed: [],
      merges: 0,
      rework: 0,
      repos: [],
      waiting: 0,
    })
  );
  const byDay = new Map(days.map((day) => [day.day, day]));
  for (const run of data.runs ?? []) {
    const day = byDay.get(utcDay(run.started_at));
    if (day === undefined) continue;
    if (run.production?.conclusion === "success") day.shipped += (run.prs ?? []).length;
    if ((run.failed_jobs ?? []).length > 0 || run.production?.conclusion === "failure") {
      day.failed.push({
        id: run.id,
        step: run.root_failing_job?.name ?? run.production?.conclusion ?? "failure",
      });
    }
  }
  const repos = new Map<string, Map<string, number>>();
  for (const pr of prs) {
    if (pr.merged_at === null) continue;
    const day = byDay.get(utcDay(pr.merged_at));
    if (day === undefined) continue;
    day.merges += 1;
    if (pr.rework) day.rework += 1;
    const counts = repos.get(day.day) ?? new Map<string, number>();
    counts.set(pr.repo, (counts.get(pr.repo) ?? 0) + 1);
    repos.set(day.day, counts);
  }
  const waiting: WaitingMerge[] = [
    ...(data.waiting ?? []),
    ...prs.filter((pr) => pr.deployed_status !== "not_tracked"),
  ];
  const line = waitingSeries(waiting, { start: data.window.from, end: data.window.to });
  const windowEnd = Date.parse(data.window.to);
  for (const day of days) {
    day.repos = [...(repos.get(day.day) ?? [])].sort((a, b) => b[1] - a[1]);
    const end = Math.min(Date.parse(`${day.day}T00:00:00Z`) + DAY_MS, windowEnd);
    day.waiting = line.filter((point) => Date.parse(point.at) <= end).at(-1)?.count ?? 0;
  }
  return days;
}
