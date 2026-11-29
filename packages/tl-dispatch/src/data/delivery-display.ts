import type { DeliveryPR, DeliveryTimelineWithMeasures } from "@/upstream/contract";
import {
  COLOR_COUNT_KEYS,
  COLOR_FACET_OPTIONS,
  type ColorFacet,
  colorKeyFor,
  type Filters,
  foldLanes,
  type Lane,
  LEFT_AXIS_WIDTH,
  MIN_LANE_WIDTH_PX,
  OTHER_LANE,
  PLACEHOLDER_LABELS,
  parentAgentLabel,
  RIGHT_SLIDER_WIDTH,
} from "@/upstream/logic/delivery";

export type { ColorFacet as DeliveryColorBy, Lane as DeliveryLane };
export { OTHER_LANE };

/** How the merges are drawn, as upstream's page keeps it in the address: on the timeline or as a
 *  sortable list (`mode=list`), the facet they are coloured by (`colorBy`, Repository when it
 *  names none), whether the timeline gives each value its own lane (`lanes=1`), and, coloured by
 *  Parent agent, the values chosen to have their own colour and lane (`agents`, once for each). */
export interface DeliveryDisplay {
  readonly mode: "timeline" | "list";
  readonly colorBy: ColorFacet;
  readonly lanes: boolean;
  readonly agents: readonly string[];
}

/** The "Colour merges by" choices, in upstream's order. */
export const COLOR_BY_OPTIONS: readonly { readonly value: ColorFacet; readonly label: string }[] =
  COLOR_FACET_OPTIONS;

const DEFAULT_COLOR_BY: ColorFacet = "repo";

/** The display the address names; a `colorBy` upstream does not know is Repository. */
export function deliveryDisplay(search: string): DeliveryDisplay {
  const params = new URLSearchParams(search);
  const named = params.get("colorBy");
  return {
    mode: params.get("mode") === "list" ? "list" : "timeline",
    colorBy:
      COLOR_FACET_OPTIONS.find((option) => option.value === named)?.value ?? DEFAULT_COLOR_BY,
    lanes: params.get("lanes") === "1",
    agents: [...new Set(params.getAll("agents"))],
  };
}

/** The address keys of `display`, as upstream writes them: no `mode` for the timeline, no
 *  `colorBy` for Repository, no `lanes` when they are off. */
export function deliveryDisplaySearch(
  display: DeliveryDisplay
): Record<"mode" | "colorBy" | "lanes" | "agents", string | readonly string[] | undefined> {
  return {
    mode: display.mode === "list" ? "list" : undefined,
    colorBy: display.colorBy === DEFAULT_COLOR_BY ? undefined : display.colorBy,
    lanes: display.lanes ? "1" : undefined,
    agents: display.agents,
  };
}

/** The values chosen to have their own colour and lane: only while coloured by Parent agent. */
const chosenOf = (display: DeliveryDisplay): readonly string[] =>
  display.colorBy === "parentAgent" ? display.agents : [];

/** A value's colour: one of the series' colours by its place, the colour the values left out
 *  share, or the placeholders' faint one. */
export type MergeColour =
  | { readonly kind: "series"; readonly slot: number }
  | { readonly kind: "other" }
  | { readonly kind: "placeholder" };

/**
 * Each value's colour, as upstream's scale gives it: from the window's counts for the facet, the
 * busiest first, so a value keeps its colour when a filter changes what is shown; placeholders
 * ("No issue" and the like) are faint and take no colour. With values chosen, those take the
 * colours in the order chosen and every other value shares Other. The fork has `colours` series
 * colours, so a value past them shares Other too.
 */
export function mergeColours(
  data: Pick<DeliveryTimelineWithMeasures, "color_counts">,
  display: DeliveryDisplay,
  colours: number
): (value: string) => MergeColour {
  const counts = data.color_counts?.[COLOR_COUNT_KEYS[display.colorBy]] ?? {};
  const chosen = chosenOf(display);
  const ranked = Object.keys(counts).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  const order = (chosen.length === 0 ? ranked : [...new Set(chosen)]).filter(
    (value) => !(value in PLACEHOLDER_LABELS)
  );
  return (value) => {
    if (value in PLACEHOLDER_LABELS) return { kind: "placeholder" };
    const slot = order.indexOf(value);
    return slot === -1 || slot >= colours ? { kind: "other" } : { kind: "series", slot };
  };
}

/** The value a merge is coloured and laned by: the first of its values for the facet. */
export const mergeValue = (pr: DeliveryPR, display: DeliveryDisplay): string =>
  colorKeyFor(pr, display.colorBy);

/** The lanes the timeline holds at most, its Other among them. */
export const MOST_LANES = 6;

/** The chart width at which upstream's folding keeps `lanes` lanes. */
const widthFor = (lanes: number) =>
  LEFT_AXIS_WIDTH + RIGHT_SLIDER_WIDTH + MIN_LANE_WIDTH_PX * (lanes + 1);

/**
 * The merges' lanes, as upstream folds them, at a fixed number of lanes where upstream counted the
 * chart's width: one lane a value (priority in P0-P3 order, any other facet busiest first), the
 * rest folded into Other, then one lane a placeholder value, always shown and last. A facet with
 * values picked in its own filter shows exactly those. Coloured by Parent agent with values
 * chosen, each chosen value the window holds has its lane, in the order chosen, and every other
 * value shares Other.
 */
export function mergeLanes(
  data: Pick<DeliveryTimelineWithMeasures, "components" | "session_groups">,
  prs: readonly DeliveryPR[],
  display: DeliveryDisplay,
  filters: Filters
): Lane[] {
  return foldLanes(prs, {
    colorBy: display.colorBy,
    lanes: true,
    filters,
    width: widthFor(MOST_LANES),
    components: data.components ?? {},
    sessionGroups: data.session_groups ?? [],
    chosen: chosenOf(display),
  });
}

/** Each value's name, as its lane names it, for the merges' key: every value the window holds,
 *  none folded. */
export function valueNames(
  data: Pick<DeliveryTimelineWithMeasures, "components" | "session_groups">,
  prs: readonly DeliveryPR[],
  display: DeliveryDisplay
): Map<string, string> {
  const lanes = foldLanes(prs, {
    colorBy: display.colorBy,
    lanes: true,
    filters: { ...EVERY_VALUE, [display.colorBy]: ["*"] },
    width: 0,
    components: data.components ?? {},
    sessionGroups: data.session_groups ?? [],
  });
  return new Map(lanes.map((lane) => [lane.key, lane.label]));
}

const EVERY_VALUE: Filters = {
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

/** The lane a merge is in, among `lanes`: its value's, else Other. */
export function laneOf(pr: DeliveryPR, display: DeliveryDisplay, lanes: readonly Lane[]): string {
  const value = mergeValue(pr, display);
  return lanes.some((lane) => lane.key === value) ? value : OTHER_LANE;
}

/** The merges of each of `days`, by the UTC day each merged, in merge order. */
export function mergesByDay(
  days: readonly { readonly day: string }[],
  prs: readonly DeliveryPR[]
): DeliveryPR[][] {
  const merged = days.map((): DeliveryPR[] => []);
  const index = new Map(days.map((day, at) => [day.day, at]));
  const inOrder = [...prs].sort((a, b) => (a.merged_at ?? "").localeCompare(b.merged_at ?? ""));
  for (const pr of inOrder) {
    if (pr.merged_at === null) continue;
    const at = index.get(new Date(pr.merged_at).toISOString().slice(0, 10));
    if (at !== undefined) merged[at]?.push(pr);
  }
  return merged;
}

/** Each lane's merges, for each of `days`, by the UTC day each merged. */
export function laneMerges(
  days: readonly { readonly day: string }[],
  prs: readonly DeliveryPR[],
  display: DeliveryDisplay,
  lanes: readonly Lane[]
): Map<string, DeliveryPR[][]> {
  const byDay = mergesByDay(days, prs);
  return new Map(
    lanes.map((lane) => [
      lane.key,
      byDay.map((merged) => merged.filter((pr) => laneOf(pr, display, lanes) === lane.key)),
    ])
  );
}

/** A Parent agent value the menu offers for its own colour and lane. */
export interface AgentOption {
  readonly value: string;
  readonly label: string;
  readonly count: number;
}

/** The Parent agent values that can have their own colour and lane, busiest first, each in words
 *  with its pull requests; a chosen value the window lacks stays listed, first. */
export function agentOptions(
  data: Pick<DeliveryTimelineWithMeasures, "color_counts" | "session_groups"> | undefined,
  chosen: readonly string[]
): AgentOption[] {
  const counts = data?.color_counts?.parent_agent ?? {};
  const busiest = Object.keys(counts)
    .filter((value) => !(value in PLACEHOLDER_LABELS))
    .sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
  return [...new Set([...chosen, ...busiest])].map((value) => ({
    value,
    label: parentAgentLabel(value, data?.session_groups ?? []),
    count: counts[value] ?? 0,
  }));
}
