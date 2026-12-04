// Upstream's issue vocabulary: the statuses in lifecycle order, their labels, and the priority an
// issue works at.
export { issuePriority } from "@upstream-dispatch/features/issue/issue-priority";
export {
  type IssueStatus,
  isIssueStatus,
  issueStatuses,
  statusLabel,
  statusText,
} from "@upstream-dispatch/features/project/board-model";
