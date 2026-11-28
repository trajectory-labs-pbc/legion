import type { ReactNode } from "react";

import type { RowOwner } from "@/data/inbox/row";
import { AgentRef, DocumentRef, IssueRef, ProjectRef, type RefProps } from "@/parts/refs";

/**
 * What a row of the Inbox belongs to, as a ref: its issue's key, its document, or its agent. In a
 * row it is plain, beside a title that already names a document, so a document shows its project.
 */
export function OwnerRef({ owner, ...shape }: RefProps & { owner: RowOwner }): ReactNode {
  switch (owner.kind) {
    case "issue":
      return <IssueRef {...shape} issueKey={owner.key} />;
    case "document":
      return shape.plain === true ? (
        <ProjectRef {...shape} project={owner.project} />
      ) : (
        <DocumentRef {...shape} name={owner.name} project={owner.project} slug={owner.slug} />
      );
    case "agent":
      return <AgentRef {...shape} name={owner.name} sessionId={owner.sessionId} />;
  }
}
