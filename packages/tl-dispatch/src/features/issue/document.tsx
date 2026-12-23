import { RecordSection } from "@legion/ui/blocks/record-section";
import { type ReactNode, useCallback, useState } from "react";

import type { DocumentToolbar } from "@/data/issue/document";
import { type Artifact, type IssueDetails, isClosed, showsApproval } from "@/data/issue/issue";
import { useDocumentItem, useOpenVersion } from "@/navigation/issue-address";
import { ApprovalChip } from "@/upstream/widgets/issue-fields";
import { DocumentMenu } from "./document-menu";
import { HeldDocument } from "./held-document";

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
  const [toolbar, setToolbar] = useState<DocumentToolbar | undefined>(undefined);
  const [showDiff, setShowDiff] = useState(false);
  const openVersion = useOpenVersion();
  const item = useDocumentItem();
  const onToolbarChange = useCallback((next: DocumentToolbar | undefined) => {
    setToolbar(next);
    if (next === undefined) setShowDiff(false);
  }, []);
  const onVersionChange = (next: number | null) => {
    setShowDiff(false);
    openVersion(artifact, next);
  };
  const closed = isClosed(issue);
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
      <HeldDocument
        artifact={artifact}
        isClosed={closed}
        onToolbarChange={onToolbarChange}
        onVersionChange={onVersionChange}
        owner={{ key: issue.key, kind: "issue" }}
        showDiff={showDiff}
        shown={shown}
        version={version}
        {...item}
      />
      {children}
    </RecordSection>
  );
}
