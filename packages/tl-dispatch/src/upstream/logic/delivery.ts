// Upstream's delivery logic, unchanged. Only src/data reads it.

export {
  COLOR_COUNT_KEYS,
  COLOR_FACET_OPTIONS,
  type ColorFacet,
  colorKeyFor,
} from "@upstream-dispatch/features/delivery/lib/colorScale";
export {
  DEPLOYED_LABELS,
  type DeployedFacet,
  FACET_KEYS,
  FACET_PARAMS,
  type FacetKey,
  type Filters,
  NO_COMPONENT,
  NO_ISSUE,
  NO_PRIORITY,
  NO_SESSION,
  PLACEHOLDER_LABELS,
  REWORK_LABELS,
  type ReworkFacet,
} from "@upstream-dispatch/features/delivery/lib/facets";
export {
  type DeliveryFreshness,
  type FreshnessRow,
  sourceFreshness,
} from "@upstream-dispatch/features/delivery/lib/freshness";
export {
  foldLanes,
  type Lane,
  LEFT_AXIS_WIDTH,
  MERGES_LANE,
  MIN_LANE_WIDTH_PX,
  OTHER_LANE,
  RIGHT_SLIDER_WIDTH,
} from "@upstream-dispatch/features/delivery/lib/lanes";
export { parentAgentLabel } from "@upstream-dispatch/features/delivery/lib/parentAgent";
export {
  buildPRListRows,
  compareIssueSort,
  leadTimeMinutes,
  type PRListRow,
  ROW_HEIGHT_PX,
  scrollTopToShowRow,
  visibleRowRange,
} from "@upstream-dispatch/features/delivery/lib/prList";
export { storedSessionTitle } from "@upstream-dispatch/features/delivery/lib/sessionTitles";
export {
  type WaitingMerge,
  waitingSeries,
} from "@upstream-dispatch/features/delivery/lib/waiting";
export {
  customRange,
  DEFAULT_WINDOW_PRESET,
  hasMalformedWindowParams,
  lastUtcDate,
  liveWindow,
  PRESET_LABELS,
  readWindow,
  utcDate,
  WINDOW_PRESETS,
  type WindowChoice,
  type WindowPreset,
} from "@upstream-dispatch/features/delivery/lib/window";
