// The fields that upstream writes with a hook each. A refused pick is reported only by the call of
// the hook that made it, so a field that two parts of the page set is held once, above both.
import { type Read, useRead } from "@/data/read";
import type { WriteToast } from "@/data/write";
import type { IssueDetails, IssuePriority } from "@/upstream/contract";
import { useIssueAssignee, useIssueDueDate, useIssuePriority } from "@/upstream/logic/issue";
import { issuePriority } from "@/upstream/logic/issues";
import { usersQuery } from "@/upstream/queries";
import type { ReportedField } from "./field";

const failureOf = (
  write: { failed: boolean; retry: (() => void) | undefined },
  text: string | undefined
): WriteToast | undefined =>
  write.failed && text !== undefined ? { retry: write.retry, text } : undefined;

export interface PriorityField extends ReportedField<IssuePriority | null> {
  /** The issue an inherited priority comes from. */
  readonly from: string | null;
}

export function usePriorityField(issue: IssueDetails): PriorityField {
  const write = useIssuePriority(issue.key, issuePriority(issue));
  return {
    failure: failureOf(write, write.stopped ?? "Could not save the priority."),
    from: write.shown.from,
    set: write.submit,
    value: write.shown.level,
  };
}

export function useAssigneeField(issue: IssueDetails): ReportedField<string | null> {
  const write = useIssueAssignee(issue.key, issue.assignee);
  return { failure: failureOf(write, write.error), set: write.submit, value: write.shown };
}

/** The people an issue can be assigned to, by login. */
export const useAssignableLogins = (): Read<readonly string[]> =>
  useRead(usersQuery(), { select: (users) => users.map((user) => user.login) });

/** The day the issue is due, `YYYY-MM-DD`. */
export function useDueDateField(issue: IssueDetails): ReportedField<string | null> {
  const write = useIssueDueDate(issue.key, issue.due_date);
  return {
    failure: failureOf(write, write.stopped ?? write.error),
    set: write.submit,
    // A Dispatch from before due dates answers none at all.
    value: write.shown ?? null,
  };
}
