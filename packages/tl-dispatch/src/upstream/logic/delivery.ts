// Upstream's delivery logic, unchanged. Only src/data reads it.

export { colorKeyFor } from "@upstream-dispatch/features/delivery/lib/colorScale";
export {
  DEPLOYED_LABELS,
  type DeployedFacet,
  FACET_KEYS,
  FACET_PARAMS,
  type FacetKey,
  type Filters,
  PLACEHOLDER_LABELS,
  REWORK_LABELS,
  type ReworkFacet,
} from "@upstream-dispatch/features/delivery/lib/facets";
export {
  type DeliveryFreshness,
  type FreshnessRow,
  sourceFreshness,
} from "@upstream-dispatch/features/delivery/lib/freshness";
export { parentAgentLabel } from "@upstream-dispatch/features/delivery/lib/parentAgent";
export { storedSessionTitle } from "@upstream-dispatch/features/delivery/lib/sessionTitles";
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
