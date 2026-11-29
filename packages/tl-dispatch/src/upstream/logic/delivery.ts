// Upstream's delivery logic, unchanged. Only src/data reads it.

export { colorKeyFor } from "@upstream-dispatch/features/delivery/lib/colorScale";
export type { Filters } from "@upstream-dispatch/features/delivery/lib/facets";
export { PLACEHOLDER_LABELS } from "@upstream-dispatch/features/delivery/lib/facets";
export {
  type DeliveryFreshness,
  type FreshnessRow,
  sourceFreshness,
} from "@upstream-dispatch/features/delivery/lib/freshness";
export {
  type WaitingMerge,
  waitingSeries,
} from "@upstream-dispatch/features/delivery/lib/waiting";
export {
  customRange,
  DEFAULT_WINDOW_PRESET,
  lastUtcDate,
  liveWindow,
  PRESET_LABELS,
  readWindow,
  utcDate,
  WINDOW_PRESETS,
  type WindowChoice,
  type WindowPreset,
} from "@upstream-dispatch/features/delivery/lib/window";
