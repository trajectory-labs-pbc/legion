import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import { type IssueSummary, issuePriorityOf, useIssue, useSpecText } from "@/data/issues";
import { priorityName } from "@/parts/issue-row";
import { Markdown } from "@/parts/markdown";
import { PriorityBars } from "@/parts/priority";
import { ReadView } from "@/parts/read-view";
import { Peek } from "@/parts/record-list";
import { PersonRef, RecordCopies } from "@/parts/refs";
import { StatusGlyph, statusLabel } from "@/parts/status";

/** How much of the spec the peek shows: its opening, not the document. */
const SPEC_LINES = 14;

/** The opening lines of a spec at the reading size (TY9). */
function SpecText({ specId }: { specId: string }): ReactNode {
  const spec = useSpecText(specId);
  return (
    <ReadView kind="pane" noun="the spec" read={spec}>
      {(text) => (
        <Markdown markdown={text.split("\n").slice(0, SPEC_LINES).join("\n")} size="reading" />
      )}
    </ReadView>
  );
}

/** The opening of the issue's spec, or a line that says it has none; each read loads and fails
 *  as a pane's part (ES4, ES6). */
function SpecOpening({ issueKey }: { issueKey: string }): ReactNode {
  const issue = useIssue(issueKey);
  return (
    <ReadView
      empty={
        <Text render={<p />} tone="muted">
          No spec yet.
        </Text>
      }
      isEmpty={(data) => data.primary_artifact_id === undefined || data.primary_artifact_id === ""}
      kind="pane"
      noun="the issue"
      read={issue}
    >
      {(data) => <SpecText specId={data.primary_artifact_id ?? ""} />}
    </ReadView>
  );
}

/** An issue in the peek: its key and upstream's copies of an issue (its key and its reference) in
 *  the bar, its properties, then the opening of its spec. `o` opens its page. */
export function IssuePeek({ issue }: { issue: IssueSummary }): ReactNode {
  return (
    <Peek
      context={issue.key}
      copies={<RecordCopies id={issue.key} reference={{ kind: "issue", key: issue.key }} />}
      leading={<StatusGlyph className="size-4" status={issue.status} />}
      open={{ label: "Open issue" }}
      properties={
        <PropertiesPanel stacked>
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
