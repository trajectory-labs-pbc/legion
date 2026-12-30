import type { ReactNode } from "react";

import { useAddressedFile } from "@/data/issue/issue";
import { ArtifactRoutePanel } from "@/upstream/widgets/artifact-panel";
import { HeldDocument, useIssueDocument } from "./held-document";
import type { IssueViewProps } from "./view-props";

/** The issue's documents and uploads, or the one the address names. */
export function FilesView({ issue, route, shown }: IssueViewProps): ReactNode {
  const { artifact, artifactFailure, artifactPending, artifactRoute, isPrimaryArtifactRoute } =
    useAddressedFile(route);
  const { closed, document, setShowDiff, showDiff, toolbar } = useIssueDocument(
    issue,
    artifact,
    artifactRoute?.version
  );
  return (
    <ArtifactRoutePanel
      active={shown}
      artifact={artifact}
      artifactFailure={artifactFailure}
      artifactPending={artifactPending}
      artifactRoute={artifactRoute}
      isClosed={closed}
      isPrimaryArtifactRoute={isPrimaryArtifactRoute}
      mounted
      onShowDiffChange={setShowDiff}
      route={route}
      showDiff={showDiff}
      toolbar={toolbar}
    >
      {artifact?.kind === "doc" ? (
        <HeldDocument artifact={artifact} shown={shown} {...document} />
      ) : null}
    </ArtifactRoutePanel>
  );
}
