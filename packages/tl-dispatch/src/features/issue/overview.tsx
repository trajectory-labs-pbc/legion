import { RecordSection } from "@legion/ui/blocks/record-section";
import type { ReactNode } from "react";

import { useDecisionsHeld } from "@/data/issue/decisions";
import { isClosed, issueDocuments, useRequirements } from "@/data/issue/issue";
import { useReaderQuestions } from "@/data/issue/questions";
import { subIssuesOf } from "@/data/issue/sub-issues";
import { DecisionsPanel } from "@/upstream/widgets/decisions";
import { IssueDocument } from "./document";
import { Questions } from "./questions";
import { ReadFailed } from "./states";
import { SubIssuesSection } from "./sub-issues";
import type { IssueViewProps } from "./view-props";

/** The issue at a glance, in the order a reader asks: what needs me, what is left, what are we
 *  building, and what did we decide. A part with nothing in it is not drawn, unless the address
 *  asks for it. */
export function OverviewView({ issue, place, route, shown }: IssueViewProps): ReactNode {
  const { drawn, isPrimaryArtifactRoute } = issueDocuments(route, issue);
  const questions = useReaderQuestions(issue);
  const decisions = useDecisionsHeld(issue.key);
  const requirements = useRequirements(issue.key);
  // The list draws open questions too. Those that wait on the reader already stand at the top.
  const decides =
    decisions.state === "ready" &&
    (decisions.data.decided > 0 ||
      decisions.data.open.some((id) => questions.every((ask) => ask.id !== id)));
  // A failed read is no empty one: the part is drawn, and says so itself.
  const showsDecisions = decides || decisions.state === "error" || place.section === "decisions";
  const version = isPrimaryArtifactRoute && route.kind === "artifact" ? route.version : undefined;
  return (
    <>
      <Questions questions={questions} />
      <SubIssuesSection subIssues={subIssuesOf(issue.children)} />
      {drawn.spec === undefined ? null : (
        <IssueDocument
          artifact={drawn.spec}
          id="spec"
          requirementCoverage={{
            requirements: requirements.state === "ready" ? requirements.data : undefined,
          }}
          issue={issue}
          shown={shown}
          title="Spec"
          version={version}
        >
          {version === undefined && requirements.state === "error" ? (
            <ReadFailed fault={requirements} noun="what the requirements lack" />
          ) : null}
        </IssueDocument>
      )}
      {showsDecisions ? (
        <RecordSection id="decisions" title="Decisions">
          <DecisionsPanel
            artifacts={issue.artifacts ?? []}
            isClosed={isClosed(issue)}
            issueKey={issue.key}
          />
        </RecordSection>
      ) : null}
    </>
  );
}
