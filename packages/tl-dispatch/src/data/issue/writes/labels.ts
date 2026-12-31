import { type Read, useRead } from "@/data/read";
import type { IssueDetails } from "@/upstream/contract";
import {
  githubAddressURL,
  ISSUE_LABEL_MAX,
  type IssueHeaderWrites,
  MAX_ISSUE_LABELS,
  parseGitHubAddress,
} from "@/upstream/logic/issue";
import { projectLabelsQuery } from "@/upstream/queries";
import type { IssueField } from "./field";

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

/** The `repo:` label Dispatch wrote on an issue it imported from GitHub, which it does not count:
 *  the one that names the repository of an issue it links to. */
export function ownRepoLabel({
  external_links,
  labels,
}: Pick<IssueDetails, "external_links" | "labels">): string | undefined {
  const own = new Set(
    (external_links ?? []).flatMap(({ url }) => {
      const address = parseGitHubAddress(url);
      return address?.kind === "issue" && githubAddressURL(address) === url
        ? [`repo:${address.owner}/${address.name}`.toLowerCase()]
        : [];
    })
  );
  return labels?.find((label) => own.has(label.toLowerCase()));
}

/** The labels the project's issues carry, to offer on this one, less those Dispatch would refuse
 *  on it, read once the picker opens. */
export const useProjectLabels = (project: string, enabled: boolean): Read<readonly string[]> =>
  useRead(
    { ...projectLabelsQuery(project), enabled },
    {
      select: (labels) =>
        labels
          .filter((label) => label.length <= ISSUE_LABEL_MAX)
          .sort((a, b) => a.localeCompare(b)),
    }
  );
