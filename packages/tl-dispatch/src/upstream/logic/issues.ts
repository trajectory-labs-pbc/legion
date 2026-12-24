// Upstream's issue vocabulary: the statuses in lifecycle order, their labels, the priority an
// issue works at, a key's project and an actor's name.
export { actorName } from "@legion/contracts/actor-label";
export { issuePriority } from "@upstream-dispatch/features/issue/issue-priority";
export {
  type IssueStatus,
  isIssueStatus,
  issueStatuses,
  laneLabel,
  priorityLanes,
  statusLabel,
  statusText,
} from "@upstream-dispatch/features/project/board-model";
export { issueProject } from "@upstream-dispatch/lib/issue-key";
