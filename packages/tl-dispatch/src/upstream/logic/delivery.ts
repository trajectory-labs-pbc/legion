// Upstream's delivery logic, unchanged. Only src/data reads it.

export { colorKeyFor } from "@upstream-dispatch/features/delivery/lib/colorScale";
export type { Filters } from "@upstream-dispatch/features/delivery/lib/facets";
export { PLACEHOLDER_LABELS } from "@upstream-dispatch/features/delivery/lib/facets";
export {
  type WaitingMerge,
  waitingSeries,
} from "@upstream-dispatch/features/delivery/lib/waiting";
export { liveWindow, readWindow } from "@upstream-dispatch/features/delivery/lib/window";
