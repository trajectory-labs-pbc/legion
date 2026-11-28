import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Skeleton } from "@legion/ui/components/skeleton";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import { CommandButton } from "@/commands/command-button";
import { type IssueSummary, issuePriorityOf, useIssue, useSpecText } from "@/data/issues";
import { priorityName } from "@/parts/issue-row";
import { Markdown } from "@/parts/markdown";
import { PriorityBars } from "@/parts/priority";
import { Peek } from "@/parts/record-list";
import { PersonRef, RecordKey, recordHref } from "@/parts/refs";
import { StatusGlyph, statusLabel } from "@/parts/status";

/** How much of the spec the peek shows: its opening, not the document. */
const SPEC_LINES = 14;

/** The opening lines of the issue's spec, or a line that says it has none. */
function SpecOpening({ issueKey }: { issueKey: string }): ReactNode {
  const issue = useIssue(issueKey);
  const specId = issue.state === "ready" ? issue.data.primary_artifact_id : undefined;
  const spec = useSpecText(specId);
  if (issue.state === "ready" && (specId === undefined || specId === "")) {
    return (
      <Text render={<p />} tone="muted">
        No spec yet.
      </Text>
    );
  }
  if (spec.state === "ready") {
    return <Markdown markdown={spec.data.split("\n").slice(0, SPEC_LINES).join("\n")} />;
  }
  if (spec.state === "error" || issue.state === "error") {
    return (
      <Text render={<p />} tone="muted">
        Dispatch did not send the spec.
      </Text>
    );
  }
  return (
    <div aria-label="Loading the spec" className="flex flex-col gap-2" role="status">
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-3/5" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  );
}

/** An issue in the peek: its properties, then the opening of its spec. Enter opens its page. */
export function IssuePeek({ issue }: { issue: IssueSummary }): ReactNode {
  return (
    <Peek
      context={issue.key}
      end={<CommandButton commandId="record-list.open" label="Open" size="sm" />}
      leading={<StatusGlyph className="size-4" status={issue.status} />}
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
            {issue.assignee === null ? (
              <Text tone="muted">Unassigned</Text>
            ) : (
              <PersonRef login={issue.assignee} variant="chip" />
            )}
          </Property>
        </PropertiesPanel>
      }
      title={issue.title}
    >
      <SpecOpening issueKey={issue.key} />
    </Peek>
  );
}
