import { PageLink } from "@/navigation/page-link";
import { routePath } from "@/navigation/page-route";
import { defineList } from "./define-list";
import { flat } from "./groups";

export interface Shirt {
  id: string;
  size: string;
}

export const SHIRT_ROWS: readonly Shirt[] = [
  { id: "a", size: "s" },
  { id: "b", size: "m" },
  { id: "c", size: "m" },
];

export const drawnShirts: string[] = [];

const READY = {
  read: { state: "ready", data: { rows: SHIRT_ROWS, now: 0 }, refreshError: undefined },
  context: undefined,
  refreshFault: undefined,
} as const;

const route = routePath({ path: "/shirts", search: ["view", "size", "group", "order"] });

export const SHIRTS = defineList<Shirt, undefined>()({
  route,
  useSource: () => READY,
  rowKey: (shirt) => shirt.id,
  rowLink: () => <PageLink page={route} />,
  views: {
    all: { label: "All shirts", filters: {}, group: "none" },
    small: { label: "Small", filters: { size: ["s"] }, group: "none" },
  },
  home: "small",
  filters: {
    size: {
      label: "Size",
      valuesOf: (shirt) => [shirt.size],
      vocabulary: () => ["s", "m"],
      valueLabel: (size) => size.toUpperCase(),
      known: (size) => size === "s" || size === "m",
    },
  },
  groupings: { none: flat<Shirt>() },
  orders: {
    id: { label: "Id", compare: (a, b) => a.id.localeCompare(b.id) },
    size: { label: "Size", compare: (a, b) => a.size.localeCompare(b.size) },
  },
  row: (shirt) => {
    drawnShirts.push(shirt.id);
    return { title: shirt.id };
  },
  words: {
    title: "Shirts",
    noun: "the shirts",
    loading: "Loading shirts",
    failed: "The shop did not send the shirts.",
    empty: { title: "No shirts", description: (view) => `${view} holds no shirt.` },
    noMatch: { title: "No matching shirts", description: "No shirt matches these filters." },
  },
});
