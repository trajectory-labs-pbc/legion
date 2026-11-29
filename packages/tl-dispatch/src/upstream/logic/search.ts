// Upstream's search bar, less its view: the two-tier search, the chips and what they send, the
// hits grouped by owner, the recent items, what the bar acts on (its scope chip), and the two
// offers, whose hooks also give the line the bar says about a press.
export {
  actorActText,
  SEARCH_OPERATOR_EXCLUDE,
  SEARCH_OPERATOR_OR,
  SEARCH_OPERATOR_PHRASE,
  SEARCH_QUERY_MAX,
  snippetSegments,
} from "@legion/contracts";
export { useProjectArtifact } from "@upstream-dispatch/features/document/useProjectArtifact";
export {
  issueStatuses,
  statusLabel as issueStatusLabel,
  statusText,
} from "@upstream-dispatch/features/project/board-model";
export { postDeletion } from "@upstream-dispatch/features/refs/post-marks";
export { referenceTriggerProps } from "@upstream-dispatch/features/refs/RefPreview";
export {
  buildIssuePath,
  buildProjectPath,
  nodeRouteFromHref,
  routeProjectOf,
} from "@upstream-dispatch/features/refs/routes";
export {
  type TextSource,
  textSourceKind,
  textSourceOf,
} from "@upstream-dispatch/features/refs/text-references";
export { textHead, treeHead } from "@upstream-dispatch/features/refs/tree-fragment";
export {
  type BarScopeLevel,
  barTargets,
  documentRouteOf,
  issueOfPage,
  readSelectedIssues,
  scopeAtCursor,
  scopeOfPage,
  scopeOfProject,
} from "@upstream-dispatch/features/search/bar-scope";
export {
  NEW_ISSUE_GROUP_ID,
  useNewIssueOffer,
} from "@upstream-dispatch/features/search/NewIssueOffer";
export type { OfferRow } from "@upstream-dispatch/features/search/offer";
export { type RecentItem, readRecents } from "@upstream-dispatch/features/search/recents";
export {
  SEND_TO_AGENT_GROUP_ID,
  useSendToAgentOffer,
} from "@upstream-dispatch/features/search/SendToAgentOffer";
export {
  type SearchBarFilters,
  type SearchFilterName,
  searchFilterChips,
  searchRequest,
} from "@upstream-dispatch/features/search/search-filters";
export {
  groupResults,
  kindLabel,
  optionId,
  type ResultGroup,
  searchOperators,
  searchResultKind,
  stepActive,
} from "@upstream-dispatch/features/search/search-model";
export {
  KEYSTROKE_DEBOUNCE_MS,
  MEANING_PAUSE_MS,
  useTieredSearch,
} from "@upstream-dispatch/features/search/useTieredSearch";
