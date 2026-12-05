import type { IssueSummary } from "@/data/issues/fields";
import { sortedValues } from "@/parts/list-page";

// Names the reader, whoever reads: one link shows each reader their own issues.
export const ME = "me";

const isReader = (login: string, me: string | undefined) =>
  me !== undefined && login.toLowerCase() === me.toLowerCase();

export const assigneeValues = (issue: IssueSummary, me: string | undefined): readonly string[] => {
  if (issue.assignee === null) return [];
  return isReader(issue.assignee, me) ? [ME, issue.assignee] : [issue.assignee];
};

export const assigneeVocabulary = (issues: readonly IssueSummary[], me: string | undefined) => [
  ME,
  ...sortedValues(issues.flatMap((issue) => assigneeValues(issue, me))).filter(
    (value) => value !== ME && !isReader(value, me)
  ),
];
