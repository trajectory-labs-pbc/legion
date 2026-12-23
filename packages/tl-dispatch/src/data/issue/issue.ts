import { type Read, useRead } from "@/data/read";
import type { Artifact, IssueDetails, UserState } from "@/upstream/contract";
import {
  type IssueRoute,
  type ItemLanding,
  type ItemRoute,
  isItemRoute,
  issueDocuments,
  useItemLanding,
} from "@/upstream/logic/issue";
import { issueCoverageQuery, issueQuery, userStateQuery } from "@/upstream/queries";

export type { Artifact, IssueDetails, IssueRoute, ItemLanding, ItemRoute, UserState };
export { isItemRoute, issueDocuments, useItemLanding };

/** One issue with its details, sub-issues, documents and open questions. */
export const useIssue = (key: string): Read<IssueDetails> => useRead(issueQuery(key));

/** What the reader keeps of each issue: its pin, and what they read and dismissed. */
export const useReaderState = (): Read<UserState> => useRead(userStateQuery());

export const isClosed = (issue: Pick<IssueDetails, "closed_at">): boolean =>
  issue.closed_at !== null;

/** How many requirements the issue's spec marks. */
export const useRequirementCount = (key: string): Read<number> =>
  useRead(issueCoverageQuery(key), { select: ({ requirements }) => requirements?.length ?? 0 });

/** Whether an approval of `artifact` is asked for or given; a draft nobody asked about says
 *  nothing. */
export const showsApproval = (issue: IssueDetails, artifact: Artifact): boolean =>
  artifact.approval !== undefined &&
  (artifact.approval.state !== "draft" ||
    (issue.open_asks ?? []).some((ask) => ask.kind === "approval"));
