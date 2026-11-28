// Upstream's route paths and the readings of a path.

// The attribute that makes a link a trigger of the hover preview the shell mounts.
export { referenceTriggerProps } from "@upstream-dispatch/features/refs/RefPreview";
export {
  AGENT_ARTIFACT_PATH,
  AGENT_LIVE_PATH,
  ANSWERS_PATH,
  buildDispatchReference,
  buildInboxPath,
  type DispatchReferenceRoute,
  liveViewSessionOf,
  PERSON_PATH,
  parseInboxSearch,
  parseIssuePath,
  parseProjectPath,
  referenceHref,
  routeFillsViewport,
  routeHasMargin,
  routeIsInbox,
  routeProjectOf,
} from "@upstream-dispatch/features/refs/routes";
// The one answer to which outside address a link may follow.
export { safeExternalHref } from "@upstream-dispatch/lib/external-href";
