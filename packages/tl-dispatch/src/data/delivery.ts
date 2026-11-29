import { isDeliveryNotConfigured } from "@/upstream/api";
import type {
  DeliveryPipelineResponse,
  DeliveryPR,
  DeliveryTimelineWithMeasures,
} from "@/upstream/contract";
import {
  colorKeyFor,
  liveWindow,
  PLACEHOLDER_LABELS,
  readWindow,
  type WaitingMerge,
  waitingSeries,
} from "@/upstream/logic/delivery";
import { deliveryPipelineQuery, deliveryTimelineQuery } from "@/upstream/queries";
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
export { isDeliveryNotConfigured };

/** The timeline of the window the address names (`window`, or `from` and `to`), unfiltered. */
export function useDeliveryTimeline(search: string): Read<DeliveryTimelineWithMeasures> {
  const timeWindow = liveWindow(readWindow(new URLSearchParams(search)));
  return useRead(deliveryTimelineQuery({ kind: "timeline", window: timeWindow, query: "" }));
}

/** The Pipeline's measures, at the day `at` pins, else now. */
export function usePipeline(at: string | undefined): Read<DeliveryPipelineResponse> {
  return useRead(
    deliveryPipelineQuery(at === undefined ? { kind: "pipeline" } : { kind: "pipeline", at })
  );
}

/** The repositories, busiest first: the order in which they take the series' colours. */
export function reposByCount(data: DeliveryTimelineWithMeasures): string[] {
  const counts = data.color_counts?.repo ?? {};
  return Object.keys(counts)
    .filter((repo) => !(repo in PLACEHOLDER_LABELS))
    .sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
}

/** The repository a merge is coloured by. */
export function mergeRepo(pr: DeliveryPR): string {
  return colorKeyFor(pr, "repo");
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
