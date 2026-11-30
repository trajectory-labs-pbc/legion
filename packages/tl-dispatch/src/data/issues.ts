import { api } from "@/upstream/api";
import {
  ISSUE_STATUSES,
  type IssueDetails,
  type IssuePriority,
  type IssueStatus,
  type IssueSummary,
  isIssueStatus,
  type Project,
} from "@/upstream/contract";
import {
  issueQuery,
  projectArchitectureSourcesQuery,
  projectIssuesQuery,
  projectsQuery,
} from "@/upstream/queries";
import { type Read, useRead } from "./read";

// Each read is upstream's query under its key, so upstream's event refresh keeps it fresh.

export type { IssueDetails, IssueStatus, IssueSummary, Project };
export { ISSUE_STATUSES, isIssueStatus };

const PRIORITIES: readonly IssuePriority[] = [0, 1, 2, 3];

/** An issue's priority as the bars read it; a value outside P0 to P3 is none. */
export function issuePriorityOf(value: number | null): IssuePriority | null {
  return PRIORITIES.find((priority) => priority === value) ?? null;
}

/** The issues of one project, every status. */
export function useProjectIssues(project: string): Read<IssueSummary[]> {
  return useRead(projectIssuesQuery(project, []));
}

/** The projects; the one a page names is found in it. */
export function useProject(key: string): Read<Project | undefined> {
  return useRead(projectsQuery(), {
    select: (projects) => projects.find((project) => project.key === key),
  });
}

/** Whether the project has an architecture source, by one read of its source list: it gives the
 *  project its Architecture tab and opens the project there. */
export function useHasArchitecture(project: string): Read<boolean> {
  return useRead(projectArchitectureSourcesQuery(project), {
    select: (sources) => sources.length > 0,
  });
}

/** One issue with its documents; nothing is read while `key` is undefined. */
export function useIssue(key: string | undefined): Read<IssueDetails> {
  return useRead({ ...issueQuery(key), enabled: key !== undefined });
}

/** The text of an issue's spec, under the key upstream's issue page reads it by. */
export function useSpecText(artifactId: string | undefined): Read<string> {
  return useRead(
    {
      queryKey: ["artifact", artifactId, "text"],
      queryFn: () => api.getArtifactText(artifactId ?? ""),
      enabled: artifactId !== undefined && artifactId !== "",
    },
    { select: (text) => text.markdown }
  );
}

/** The issues grouped by status, in the lifecycle's order; an unknown status goes last. */
export function byStatus(
  issues: readonly IssueSummary[]
): { status: string; issues: IssueSummary[] }[] {
  const groups = new Map<string, IssueSummary[]>();
  for (const status of ISSUE_STATUSES) groups.set(status, []);
  for (const issue of issues) {
    const group = groups.get(issue.status);
    if (group === undefined) groups.set(issue.status, [issue]);
    else group.push(issue);
  }
  return [...groups]
    .filter(([, rows]) => rows.length > 0)
    .map(([status, rows]) => ({
      status,
      issues: rows.sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0)),
    }));
}
