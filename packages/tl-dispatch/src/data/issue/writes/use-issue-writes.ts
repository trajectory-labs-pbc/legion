import type { IssueDetails, UserState } from "@/upstream/contract";
import { stateForIssue, useIssueHeaderWrites } from "@/upstream/logic/issue";
import { type ReleaseWrite, releaseWrite } from "./claim";
import { type RelationWrites, relationWrites, type TitleWrite, titleWrite } from "./drafts";
import type { IssueField } from "./field";
import { labelsField } from "./labels";
import { type PriorityField, usePriorityField } from "./picks";
import { type PinWrite, pinWrite } from "./pin";
import { type StatusWrite, statusWrite } from "./status";

/** The writes the page holds in one place: those that share upstream's one hook, which keeps the
 *  drafts and the parent rule's question, and the priority, which a key sets as well as its picker.
 *  A field only its picker sets calls its own hook there (`picks.ts`). */
export interface IssueWrites {
  readonly labels: IssueField<readonly string[]>;
  readonly pin: PinWrite;
  readonly priority: PriorityField;
  readonly relations: RelationWrites;
  readonly release: ReleaseWrite;
  readonly status: StatusWrite;
  readonly title: TitleWrite;
}

export function useIssueWrites(issue: IssueDetails, state: UserState | undefined): IssueWrites {
  const reader = stateForIssue(state, issue.key);
  const header = useIssueHeaderWrites(issue, reader);
  const priority = usePriorityField(issue);
  return {
    labels: labelsField(header, issue),
    pin: pinWrite(header, issue.key, reader.pinned),
    priority,
    relations: relationWrites(header),
    release: releaseWrite(header, issue.key),
    status: statusWrite(header, issue),
    title: titleWrite(header),
  };
}
