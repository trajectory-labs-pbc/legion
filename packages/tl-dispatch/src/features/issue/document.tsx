import { RecordSection } from "@legion/ui/blocks/record-section";
import type { ReactNode } from "react";

import { type Artifact, type IssueDetails, showsApproval } from "@/data/issue/issue";
import { ApprovalChip } from "@/upstream/widgets/issue-fields";
import { DocumentMenu } from "./document-menu";
import { HeldDocument, useIssueDocument } from "./held-document";

/** A document of the issue as one section of a view, in upstream's editor: its name, then its
 *  approval, and its menu at the right. */
export function IssueDocument({
  id,
  title,
  artifact,
  issue,
  shown,
  version,
  children,
}: {
  id: string;
  title: string;
  artifact: Artifact;
  issue: IssueDetails;
  /** Whether the view that draws it shows. */
  shown: boolean;
  version?: number;
  /** After the document, such as what its requirements lack. */
  children?: ReactNode;
}): ReactNode {
  const { closed, document, onVersionChange, setShowDiff, showDiff, toolbar } = useIssueDocument(
    issue,
    artifact,
    version
  );
  return (
    <RecordSection
      end={
        toolbar === undefined ? null : (
          <DocumentMenu
            closed={closed}
            onShowDiffChange={setShowDiff}
            onVersionChange={onVersionChange}
            showDiff={showDiff}
            title={title}
            toolbar={toolbar}
            version={version}
          />
        )
      }
      id={id}
      meta={
        showsApproval(issue, artifact) ? (
          <ApprovalChip artifact={artifact} layout="contents" showActions variant="header" />
        ) : null
      }
      title={title}
    >
      <HeldDocument artifact={artifact} shown={shown} {...document} />
      {children}
    </RecordSection>
  );
}
