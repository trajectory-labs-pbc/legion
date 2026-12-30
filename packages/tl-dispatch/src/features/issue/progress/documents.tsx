import { RecordSection } from "@legion/ui/blocks/record-section";
import type { ReactNode } from "react";

import {
  type Artifact,
  type issueDocuments,
  PROGRESS_DOCUMENTS,
  type ProgressDocument,
} from "@/data/issue/issue";
import { useOpenIssuePart, useOpenVersion } from "@/navigation/issue-address";
import { IssueDocument } from "../document";
import { Fold } from "../fold";
import type { Opening } from "../one-open";
import type { IssueViewProps } from "../view-props";

const DOCUMENT_TITLES: Record<ProgressDocument, string> = {
  plan: "Plan",
  verification: "Verification",
};

/** The documents an issue has, by their roles. */
export type DrawnDocuments = Pick<ReturnType<typeof issueDocuments>["drawn"], ProgressDocument>;

/** A document is open while the address is its own, since the comments beside it follow the
 *  address. */
function useDocumentOpening({ issue, place, shown }: IssueViewProps) {
  const openVersion = useOpenVersion();
  const openPart = useOpenIssuePart(issue.key);
  return (role: ProgressDocument, document: Artifact): Opening => ({
    onOpenChange: (open) => (open ? openVersion(document, null) : openPart("steps")),
    open: shown && place.section === role,
  });
}

/** The plan and the verification document, which say why, each folded under its name. */
export function DocumentsSection({
  drawn,
  view,
}: {
  drawn: DrawnDocuments;
  view: IssueViewProps;
}): ReactNode {
  const { issue, route, shown } = view;
  const opening = useDocumentOpening(view);
  const version = route.kind === "artifact" ? route.version : undefined;
  return (
    <RecordSection title="Documents">
      {PROGRESS_DOCUMENTS.map((role) => {
        const title = DOCUMENT_TITLES[role];
        const document = drawn[role];
        return document === undefined ? null : (
          <Fold id={role} key={role} opening={opening(role, document)} title={title}>
            <IssueDocument
              artifact={document}
              id={`${role}-document`}
              issue={issue}
              shown={shown}
              title={title}
              version={version}
            />
          </Fold>
        );
      })}
    </RecordSection>
  );
}
