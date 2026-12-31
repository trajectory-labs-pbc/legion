import { RecordSection } from "@legion/ui/blocks/record-section";
import type { ComponentProps, ReactNode } from "react";

import type { Artifact, IssueDetails } from "@/data/issue/issue";
import type { ArtifactDocument } from "@/upstream/widgets/artifact-document";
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
  requirementCoverage,
  children,
}: {
  id: string;
  title: string;
  artifact: Artifact;
  issue: IssueDetails;
  /** Whether the view that draws it shows. */
  shown: boolean;
  version?: number;
  /** For the spec: what each requirement lacks, which the document marks beside its words. */
  requirementCoverage?: ComponentProps<typeof ArtifactDocument>["requirementCoverage"];
  /** After the document, such as a read of its requirements that failed. */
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
      meta={<ApprovalChip artifact={artifact} layout="contents" variant="header" />}
      title={title}
    >
      <HeldDocument
        artifact={artifact}
        requirementCoverage={requirementCoverage}
        shown={shown}
        {...document}
      />
      {children}
    </RecordSection>
  );
}
