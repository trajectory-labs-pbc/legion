import { useRead } from "@/data/read";
import type { IssueDetails } from "@/upstream/contract";
import { ISSUE_LABEL_MAX, type IssueHeaderWrites, MAX_ISSUE_LABELS } from "@/upstream/logic/issue";
import { projectIssuesQuery } from "@/upstream/queries";
import type { IssueField } from "./field";

/** The issue's labels, saved as one set. */
export function labelsField(
  { labels }: Pick<IssueHeaderWrites, "labels">,
  issue: Pick<IssueDetails, "key" | "labels">
): IssueField<readonly string[]> {
  const saving = labels.isPending ? labels.variables?.labels : undefined;
  return {
    set: (next) => labels.mutate({ issueKey: issue.key, labels: [...next] }),
    value: saving ?? issue.labels ?? [],
  };
}

/** What Dispatch takes as an issue's labels, beside its `ownRepoLabel`. */
export const LABEL_LIMITS = { maxCount: MAX_ISSUE_LABELS, maxLength: ISSUE_LABEL_MAX };

const GITHUB_ISSUE = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/\d+$/;

/** The `repo:` label Dispatch wrote on an issue it imported from GitHub, which it does not count:
 *  the one that names the repository of an issue it links to. */
export function ownRepoLabel({
  external_links,
  labels,
}: Pick<IssueDetails, "external_links" | "labels">): string | undefined {
  const own = new Set(
    (external_links ?? []).flatMap(({ url }) => {
      const repo = GITHUB_ISSUE.exec(url)?.[1];
      return repo === undefined ? [] : [`repo:${repo}`.toLowerCase()];
    })
  );
  return labels?.find((label) => own.has(label.toLowerCase()));
}

/** The labels the project's issues carry, to offer on this one, less those Dispatch would refuse
 *  on it. The project's own list of issues holds them, so it is read once the picker opens. */
export function useProjectLabels(project: string, enabled: boolean): readonly string[] {
  const read = useRead(
    { ...projectIssuesQuery(project, []), enabled },
    {
      select: (issues) =>
        [...new Set(issues.flatMap((issue) => issue.labels ?? []))]
          .filter((label) => label.length <= ISSUE_LABEL_MAX)
          .sort((a, b) => a.localeCompare(b)),
    }
  );
  return read.state === "ready" ? read.data : [];
}
