// Upstream's route paths and the readings of a path.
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
  parseIssuePath,
  parseProjectPath,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
  unknownToShell,
} from "@upstream-dispatch/features/refs/page-routes";
