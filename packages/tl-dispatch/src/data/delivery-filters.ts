import type { DeliveryTimelineWithMeasures } from "@/upstream/contract";
import {
  DEPLOYED_LABELS,
  type DeployedFacet,
  FACET_KEYS,
  FACET_PARAMS,
  type FacetKey,
  type Filters,
  PLACEHOLDER_LABELS,
  parentAgentLabel,
  REWORK_LABELS,
  type ReworkFacet,
} from "@/upstream/logic/delivery";

export type { FacetKey as DeliveryFacetKey, Filters as DeliveryFilters };

/** Each facet of the timeline, by its address key and its name, in upstream's panel's order. */
export const DELIVERY_FACETS: readonly { readonly key: FacetKey; readonly name: string }[] = [
  { key: "rework", name: "Rework" },
  { key: "deployed", name: "Deployed" },
  { key: "repo", name: "Repository" },
  { key: "parentAgent", name: "Parent agent" },
  { key: "session", name: "Session" },
  { key: "issue", name: "Dispatch issue" },
  { key: "priority", name: "Priority" },
  { key: "component", name: "Component" },
  { key: "author", name: "Author" },
];

const REWORK_VALUES = Object.keys(REWORK_LABELS) as ReworkFacet[];
const DEPLOYED_VALUES = Object.keys(DEPLOYED_LABELS) as DeployedFacet[];
const isRework = (value: string): value is ReworkFacet =>
  (REWORK_VALUES as string[]).includes(value);
const isDeployed = (value: string): value is DeployedFacet =>
  (DEPLOYED_VALUES as string[]).includes(value);

/** The facets and the search the address names, as upstream's page reads them: each facet's key
 *  once for each value (`?repo=a&repo=b`), and `q`. A Rework or Deployed value the server does
 *  not know is dropped. */
export function deliveryFilters(search: string): Filters {
  const params = new URLSearchParams(search);
  const all = (key: FacetKey) => params.getAll(key);
  return {
    repo: all("repo"),
    parentAgent: all("parentAgent"),
    session: all("session"),
    issue: all("issue"),
    priority: all("priority"),
    component: all("component"),
    author: all("author"),
    rework: all("rework").filter(isRework),
    deployed: all("deployed").filter(isDeployed),
    search: params.get("q") ?? "",
  };
}

/** The address keys of `filters`, as upstream writes them: each facet's values in its key, and
 *  `q` only when the search holds more than spaces. */
export function deliveryFilterSearch(
  filters: Filters
): Partial<Record<FacetKey | "q", string | readonly string[]>> {
  const search: Partial<Record<FacetKey | "q", string | readonly string[]>> = {};
  for (const key of FACET_KEYS) search[key] = filters[key];
  if (filters.search.trim() !== "") search.q = filters.search;
  return search;
}

/** Whether a facet has a value picked. The search is not a facet: its box shows what it holds. */
export const facetPicked = (filters: Filters): boolean =>
  FACET_KEYS.some((key) => filters[key].length > 0);

/** The query the timeline is read with: the settled search as `q`, and each facet's values under
 *  its server parameter (`parentAgent` as `parent_agent`), as upstream's page sends them. */
export function timelineFilterQuery(filters: Filters, search: string): string {
  const params = new URLSearchParams();
  if (search !== "") params.set("q", search);
  for (const key of FACET_KEYS) {
    for (const value of filters[key]) params.append(FACET_PARAMS[key], value);
  }
  return params.toString();
}

/** One value a facet offers: what the address writes, what a person reads, and how many pull
 *  requests of the window it holds with every other facet applied. */
export interface DeliveryFacetOption {
  readonly value: string;
  readonly label: string;
  readonly count: number;
}

/** A facet as the Filter menu lists it. */
export interface DeliveryFacetField {
  readonly key: FacetKey;
  readonly name: string;
  readonly options: readonly DeliveryFacetOption[];
  readonly picked: readonly string[];
}

type FacetData = Pick<
  DeliveryTimelineWithMeasures,
  "facet_counts" | "components" | "issue_titles" | "session_groups"
>;

/** How many sub-components each component has in the window's projects, counted once under each
 *  of its ancestors, as upstream's panel counts them. */
function subComponents(components: FacetData["components"]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const component of Object.values(components ?? {})) {
    const seen = new Set<string>();
    for (let parent = component.parent; parent !== null && !seen.has(parent); ) {
      seen.add(parent);
      counts.set(parent, (counts.get(parent) ?? 0) + 1);
      parent = components?.[parent]?.parent ?? null;
    }
  }
  return counts;
}

/** A facet's value in words, as upstream's panel writes it: a placeholder by its cause, an issue
 *  with its title, a component by its title and how many sub-components picking it includes, a
 *  session group by its name, and any other value as the server wrote it. */
function valueLabel(
  key: FacetKey,
  value: string,
  data: FacetData,
  children: ReadonlyMap<string, number>
): string {
  if (key === "rework") return REWORK_LABELS[value as ReworkFacet] ?? value;
  if (key === "deployed") return DEPLOYED_LABELS[value as DeployedFacet] ?? value;
  const placeholder = PLACEHOLDER_LABELS[value];
  if (placeholder !== undefined) return placeholder;
  if (key === "issue") return `${value} — ${data.issue_titles?.[value] ?? ""}`;
  if (key === "component") {
    const title = data.components?.[value]?.title ?? value;
    const count = children.get(value) ?? 0;
    if (count === 0) return title;
    return `${title} (includes ${count} sub-component${count === 1 ? "" : "s"})`;
  }
  if (key === "parentAgent") return parentAgentLabel(value, data.session_groups ?? []);
  return value;
}

/**
 * The facets the Filter menu lists, by upstream's panel's rules: each with its values and the
 * count the server gave each, Rework and Deployed in their fixed order and every other facet
 * busiest first, and a picked value the window no longer holds listed first, so it can be
 * unticked. A facet with no value in the window and none picked is left out.
 */
export function deliveryFacetFields(data: FacetData, filters: Filters): DeliveryFacetField[] {
  const children = subComponents(data.components);
  return DELIVERY_FACETS.flatMap(({ key, name }) => {
    const counts = data.facet_counts?.[FACET_PARAMS[key]] ?? {};
    const values =
      key === "rework"
        ? REWORK_VALUES
        : key === "deployed"
          ? DEPLOYED_VALUES
          : Object.keys(counts).sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
    const picked = filters[key];
    if (values.length === 0 && picked.length === 0) return [];
    const options = [...new Set<string>([...picked, ...values])].map((value) => ({
      value,
      label: valueLabel(key, value, data, children),
      count: counts[value] ?? 0,
    }));
    return [{ key, name, options, picked }];
  });
}

/** `filters` with a facet's values replaced. */
export function withFacet(filters: Filters, key: FacetKey, values: readonly string[]): Filters {
  if (key === "rework") return { ...filters, rework: values.filter(isRework) };
  if (key === "deployed") return { ...filters, deployed: values.filter(isDeployed) };
  return { ...filters, [key]: [...values] };
}
