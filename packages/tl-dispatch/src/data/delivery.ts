import { isDeliveryNotConfigured } from "@/upstream/api";
import type {
  DeliveryPipelineResponse,
  DeliveryPR,
  DeliveryTimelineWithMeasures,
} from "@/upstream/contract";
import {
  colorKeyFor,
  type Filters,
  liveWindow,
  PLACEHOLDER_LABELS,
  readWindow,
  type WaitingMerge,
} from "@/upstream/logic/delivery";
import { deliveryPipelineQuery, deliveryTimelineQuery } from "@/upstream/queries";
import { type Read, useRead } from "./read";

// Both reads are upstream's live views under its keys: the page's one socket keeps them current.

export type {
  DeliveryLeadTimeTiming,
  DeliveryPipelineResponse,
  DeliveryPR,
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

/** No facet chosen: the timeline shows every merge of the window. */
const NO_FILTERS: Filters = {
  repo: [],
  parentAgent: [],
  session: [],
  issue: [],
  priority: [],
  component: [],
  author: [],
  rework: [],
  deployed: [],
  search: "",
};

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

/** What upstream's timeline takes beside its colours, coloured by repository with no lanes. */
export function timelineProps(data: DeliveryTimelineWithMeasures) {
  const prs = data.prs ?? [];
  const waiting: WaitingMerge[] = [
    ...(data.waiting ?? []),
    ...prs.filter((pr) => pr.deployed_status !== "not_tracked"),
  ];
  return {
    prs,
    waiting,
    runs: data.runs ?? [],
    window: { start: data.window.from, end: data.window.to },
    colorBy: "repo" as const,
    lanes: false,
    filters: NO_FILTERS,
    components: data.components ?? {},
    sessionGroups: data.session_groups ?? [],
    chosen: [],
  };
}
