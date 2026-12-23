// Upstream's route paths and the readings of a path.
export { itemFromSearch } from "@legion/contracts/dispatch-href";
export {
  AGENT_ARTIFACT_PATH,
  AGENT_LIVE_PATH,
  ANSWERS_PATH,
  buildInboxPath,
  buildIssuePath,
  liveViewSessionOf,
  PERSON_PATH,
  parseIssuePath,
  parseProjectPath,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
  unknownToShell,
} from "@upstream-dispatch/features/refs/page-routes";
export {
  buildReferencePath,
  documentRoute,
  parseInboxSearch,
} from "@upstream-dispatch/features/refs/routes";
export { firstHighlightTerm } from "@upstream-dispatch/features/search/search-model";
