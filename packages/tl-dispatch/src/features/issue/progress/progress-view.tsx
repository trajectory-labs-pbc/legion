import { EmptyState } from "@legion/ui/blocks/states";
import type { ReactNode } from "react";

import { PipelineIcon } from "@/commands/icons";
import { type Artifact, type IssueRoute, issueDocuments } from "@/data/issue/issue";
import { useIssueChecks, useIssueTasks } from "@/data/issue/progress";
import type { Read } from "@/data/read";
import { documentHref } from "@/navigation/issue-address";
import { AddressRedirect } from "@/navigation/page-link";
import type { IssueViewProps } from "../view-props";
import { ChecksSection } from "./checks";
import { DocumentsSection, type DrawnDocuments } from "./documents";
import { TasksSection } from "./tasks";

/** Whether a list was read and holds nothing. While it loads or after it failed, nobody knows. */
const isKnownEmpty = (read: Read<readonly unknown[]>): boolean =>
  read.state === "ready" && read.data.length === 0;

/** The document an address of a part goes on to: the plan's its plan, and the checks' the
 *  verification where there is no check to show. */
function documentAsked(
  route: IssueRoute,
  drawn: DrawnDocuments,
  unchecked: boolean
): Artifact | undefined {
  if (route.kind === "plan") return drawn.plan;
  if (route.kind === "verification" && unchecked) return drawn.verification;
  return undefined;
}

/** How the work goes: each task of the plan with its steps, then each check, then the documents
 *  that say why. */
export function ProgressView(view: IssueViewProps): ReactNode {
  const { issue, route, shown } = view;
  const tasks = useIssueTasks(issue.key);
  const checks = useIssueChecks(issue.key);
  const { drawn } = issueDocuments({ key: issue.key, kind: "issue" }, issue);
  const unchecked = isKnownEmpty(checks);
  const undocumented = drawn.plan === undefined && drawn.verification === undefined;
  if (isKnownEmpty(tasks) && unchecked && undocumented) {
    return (
      <EmptyState
        description="Its tasks and checks show here once it has a plan."
        icon={<PipelineIcon />}
        title="No work planned yet"
      />
    );
  }
  const asked = documentAsked(route, drawn, unchecked);
  return (
    <>
      {asked === undefined ? null : <AddressRedirect to={documentHref(asked)} />}
      <TasksSection issueKey={issue.key} shown={shown} tasks={tasks} />
      {unchecked ? null : <ChecksSection checks={checks} />}
      <DocumentsSection drawn={drawn} view={view} />
    </>
  );
}
