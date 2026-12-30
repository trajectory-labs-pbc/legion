// Upstream's route paths and the readings of a path.
export { itemFromSearch } from "@legion/contracts/dispatch-href";
export {
  AGENT_ARTIFACT_PATH,
  AGENT_LIVE_PATH,
  AGENT_WORKSPACE_PATH,
  ANSWERS_PATH,
  PERSON_PATH,
} from "@upstream-dispatch/app-route-paths";
export { buildInboxPath, parseInboxSearch } from "@upstream-dispatch/features/inbox/inbox-route";
export { continuesExpiredFollowing } from "@upstream-dispatch/features/issue-page/slots/following";
export {
  buildIssuePath,
  parseIssuePath,
  parseProjectPath,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
  unknownToShell,
} from "@upstream-dispatch/features/refs/page-routes";
export { buildReferencePath, documentRoute } from "@upstream-dispatch/features/refs/routes";
export { firstHighlightTerm } from "@upstream-dispatch/features/search/search-model";
