import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import { type IssueSummary, issuePriorityOf, useIssue, useSpecText } from "@/data/issues";
import { ReadFailure } from "@/data/read-failure";
import { PaneSkeleton } from "@/loading/page-skeleton";
import { priorityName } from "@/parts/issue-row";
import { Markdown } from "@/parts/markdown";
import { PriorityBars } from "@/parts/priority";
import { Peek } from "@/parts/record-list";
import { PersonRef, RecordKey, recordHref } from "@/parts/refs";
import { StatusGlyph, statusLabel } from "@/parts/status";

/** How much of the spec the peek shows: its opening, not the document. */
const SPEC_LINES = 14;

/** The opening lines of the issue's spec, at the reading size (TY9), or a line that says it has
 *  none; three still lines while it loads, and its failure with Retry. */
function SpecOpening({ issueKey }: { issueKey: string }): ReactNode {
  const issue = useIssue(issueKey);
  const specId = issue.state === "ready" ? issue.data.primary_artifact_id : undefined;
  const spec = useSpecText(specId);
  if (issue.state === "error") return <ReadFailure fault={issue} noun="the issue" />;
  if (issue.state === "ready" && (specId === undefined || specId === "")) {
    return (
      <Text render={<p />} tone="muted">
        No spec yet.
      </Text>
    );
  }
  if (spec.state === "error") return <ReadFailure fault={spec} noun="the spec" />;
  if (spec.state === "ready") {
    return (
      <Markdown markdown={spec.data.split("\n").slice(0, SPEC_LINES).join("\n")} size="reading" />
    );
  }
  return <PaneSkeleton label="Loading the spec" />;
}

/** An issue in the peek: its properties, then the opening of its spec. `o` opens its page. */
export function IssuePeek({ issue }: { issue: IssueSummary }): ReactNode {
  return (
    <Peek
      context={issue.key}
      leading={<StatusGlyph className="size-4" status={issue.status} />}
      open={{ label: "Open issue" }}
      properties={
        <PropertiesPanel stacked>
          <Property label="Key">
            <RecordKey
              href={recordHref.issue(issue.key)}
              id={issue.key}
              reference={{ kind: "issue", key: issue.key }}
            />
          </Property>
          <Property label="Status">
            <StatusGlyph status={issue.status} />
            {statusLabel(issue.status)}
          </Property>
          <Property label="Priority">
            <PriorityBars
              label={`Priority: ${priorityName(issue.priority)}`}
              rank={{ priority: issuePriorityOf(issue.priority) }}
            />
            {priorityName(issue.priority)}
          </Property>
          <Property label="Assignee">
            {issue.assignee === null ? null : <PersonRef login={issue.assignee} variant="chip" />}
          </Property>
        </PropertiesPanel>
      }
      title={issue.title}
    >
      <SpecOpening issueKey={issue.key} />
    </Peek>
  );
}
