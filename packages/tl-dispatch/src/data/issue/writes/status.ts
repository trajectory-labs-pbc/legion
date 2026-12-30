import type { IssueDetails } from "@/upstream/contract";
import type { IssueHeaderWrites } from "@/upstream/logic/issue";
import type { IssueField } from "./field";

/** A move of the issue to one status, off while the status shown says it is made. */
interface StatusMove {
  readonly enabled: boolean;
  readonly run: () => void;
}

export interface StatusWrite extends IssueField<string> {
  readonly close: StatusMove;
  readonly reopen: StatusMove;
  /** The question Dispatch's parent rule asks of a status, for `IssueStatusNotes`. */
  readonly question: IssueHeaderWrites["statusMove"];
}

/** The issue's status. Close, Reopen and a pick are one write: it waits behind a title still being
 *  saved, where upstream's `requestStatus` would drop the press. */
export function statusWrite(
  {
    pendingStatus,
    pickStatus,
    statusMove,
  }: Pick<IssueHeaderWrites, "pendingStatus" | "pickStatus" | "statusMove">,
  issue: Pick<IssueDetails, "status">
): StatusWrite {
  // A pick shows from its press, so a second press finds its move made and sends nothing.
  const value = pendingStatus ?? issue.status;
  return {
    close: { enabled: value !== "done", run: () => pickStatus("done") },
    question: statusMove,
    reopen: { enabled: value === "done", run: () => pickStatus("backlog") },
    set: pickStatus,
    value,
  };
}
