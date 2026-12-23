import { type ComponentProps, type ReactNode, useState } from "react";

import { isClosed, issueDocuments } from "@/data/issue/issue";
import { useDocumentItem, useOpenVersion } from "@/navigation/issue-address";
import { ArtifactRoutePanel } from "@/upstream/widgets/artifact-panel";
import { HeldDocument } from "./held-document";
import type { IssueViewProps } from "./view";

/** The issue's documents and uploads, or the one the address names. */
export function FilesView({ issue, route, shown }: IssueViewProps): ReactNode {
  const { drawn, isPrimaryArtifactRoute } = issueDocuments(route, issue);
  const [showDiff, setShowDiff] = useState(false);
  const [toolbar, setToolbar] =
    useState<ComponentProps<typeof ArtifactRoutePanel>["toolbar"]>(undefined);
  const openVersion = useOpenVersion();
  const artifactRoute = route.kind === "artifact" ? route : undefined;
  const document = drawn.artifacts;
  const item = useDocumentItem();
  const closed = isClosed(issue);
  return (
    <ArtifactRoutePanel
      active={shown}
      artifact={document}
      artifactRoute={artifactRoute}
      isClosed={closed}
      isPrimaryArtifactRoute={isPrimaryArtifactRoute}
      mounted
      onShowDiffChange={setShowDiff}
      route={route}
      showDiff={showDiff}
      toolbar={toolbar}
    >
      {document?.kind === "doc" ? (
        <HeldDocument
          artifact={document}
          isClosed={closed}
          onToolbarChange={setToolbar}
          onVersionChange={(version) => {
            setShowDiff(false);
            openVersion(document, version);
          }}
          owner={{ key: issue.key, kind: "issue" }}
          showDiff={showDiff}
          shown={shown}
          version={artifactRoute?.version}
          {...item}
        />
      ) : null}
    </ArtifactRoutePanel>
  );
}
