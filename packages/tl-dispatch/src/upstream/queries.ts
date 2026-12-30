// Upstream's server reads, as query options.
export {
  asksWaitingCountQuery,
  inboxQuery,
  inboxThreadsQuery,
  issueCoverageQuery,
  issueQuery,
  issueResultsQuery,
  issueStepsQuery,
  myRepliesCountQuery,
  myRepliesKey,
  prioritiesQuery,
  prioritySummaryQuery,
  projectIssuesQuery,
  projectsQuery,
  userAgentStateQuery,
  userStateQuery,
  usersQuery,
  whoAmIQuery,
} from "@upstream-dispatch/api/queries";
export { credentialCapabilitiesQuery } from "@upstream-dispatch/features/credentials/logic/capabilities";
export { credentialGrantsQuery } from "@upstream-dispatch/features/credentials/logic/grants";
export { machineLoginsQuery } from "@upstream-dispatch/features/credentials/logic/machineLogins";
export { signInsQuery } from "@upstream-dispatch/features/credentials/logic/signins";
export { credentialPendingQuery } from "@upstream-dispatch/features/credentials/pending";
export { issueDecisionsQuery } from "@upstream-dispatch/features/doc/spec-marks";
