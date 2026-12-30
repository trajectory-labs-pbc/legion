import { usePrefetchQuery } from "@tanstack/react-query";

import { type Read, useRead } from "@/data/read";
import type { Artifact, IssueDetails, UserState } from "@/upstream/contract";
import {
  type IssueRoute,
  isItemRoute,
  issueDocuments,
  useItemLanding,
} from "@/upstream/logic/issue";
import {
  issueCoverageQuery,
  issueDecisionsQuery,
  issueQuery,
  userStateQuery,
} from "@/upstream/queries";

export type { Artifact, IssueDetails, IssueRoute, UserState };
export { isItemRoute, issueDocuments, useItemLanding };

/** One issue with its details, sub-issues, documents and open questions. */
export const useIssue = (key: string): Read<IssueDetails> => useRead(issueQuery(key));

/** Starts what the overview reads by the issue's key alone, beside the issue's own read. */
export function useIssueFirstReads(key: string): void {
  usePrefetchQuery(issueDecisionsQuery(key, true));
  usePrefetchQuery(issueCoverageQuery(key));
}

/** What the reader keeps of each issue: its pin, and what they read and dismissed. */
export const useReaderState = (): Read<UserState> => useRead(userStateQuery());

export const isClosed = (issue: Pick<IssueDetails, "closed_at">): boolean =>
  issue.closed_at !== null;

/** How many requirements the issue's spec marks. */
export const useRequirementCount = (key: string): Read<number> =>
  useRead(issueCoverageQuery(key), { select: ({ requirements }) => requirements?.length ?? 0 });

/** The documents that open in Progress, in the order they are read. */
export const PROGRESS_DOCUMENTS = ["plan", "verification"] as const;
export type ProgressDocument = (typeof PROGRESS_DOCUMENTS)[number];

/** A document that has a part of its own in a view of the issue. */
export type DocumentRole = "spec" | ProgressDocument;

/** The role of the document `route` names; none for any other document, or where it names none. */
export function documentRoleAt(route: IssueRoute, issue: IssueDetails): DocumentRole | undefined {
  const { drawn, isPrimaryArtifactRoute } = issueDocuments(route, issue);
  if (isPrimaryArtifactRoute) return "spec";
  const named = drawn.artifacts?.id;
  if (named === undefined) return undefined;
  return PROGRESS_DOCUMENTS.find((role) => drawn[role]?.id === named);
}
