// Upstream's issue vocabulary: the statuses in lifecycle order and the priorities, each with its
// label, the priority an issue works at, and an actor's name.
export { actorName } from "@legion/contracts/actor-label";
export { issuePriority } from "@upstream-dispatch/features/issue/issue-priority";
export {
  type IssueStatus,
  isIssueStatus,
  issueStatuses,
  laneLabel,
  priorityLanes,
  statusText,
} from "@upstream-dispatch/features/project/board-model";
