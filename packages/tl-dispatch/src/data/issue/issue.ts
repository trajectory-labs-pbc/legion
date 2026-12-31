import { usePrefetchQuery } from "@tanstack/react-query";

import { type Read, useRead } from "@/data/read";
import type { Artifact, IssueDetails, RequirementCoverage, UserState } from "@/upstream/contract";
import {
  type IssueRoute,
  isItemRoute,
  issueDocuments,
  useIssueDetail,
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
  usePrefetchQuery(issueCoverageQuery(key, false));
}

/** What the reader keeps of each issue: its pin, and what they read and dismissed. */
export const useReaderState = (): Read<UserState> => useRead(userStateQuery());

export const isClosed = (issue: Pick<IssueDetails, "closed_at">): boolean =>
  issue.closed_at !== null;

/** The requirements the issue's spec marks, each with what it lacks. */
export const useRequirements = (key: string): Read<readonly RequirementCoverage[]> =>
  useRead(issueCoverageQuery(key, false), { select: ({ requirements }) => requirements ?? [] });

/** The document or file `route` names outside the issue's own parts. The issue's read lists its
 *  documents alone, so upstream reads any other by its address. */
export function useAddressedFile(route: IssueRoute) {
  const detail = useIssueDetail(route);
  return {
    artifact: detail.artifactMissing ? undefined : detail.drawn.artifacts,
    artifactFailure: detail.artifactFailure,
    artifactPending: detail.artifactPending,
    artifactRoute: detail.artifactRoute,
    isPrimaryArtifactRoute: detail.isPrimaryArtifactRoute,
  };
}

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
