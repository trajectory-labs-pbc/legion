import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

import type { DocumentToolbar } from "@/data/issue/document";
import { type Artifact, type IssueDetails, isClosed } from "@/data/issue/issue";
import { useDocumentItem, useOpenVersion } from "@/navigation/issue-address";
import { ArtifactDocument } from "@/upstream/widgets/artifact-document";

interface Holder {
  readonly held: string | undefined;
  readonly hold: (place: string) => void;
}

const HolderContext = createContext<Holder>({ held: undefined, hold: () => {} });

/** Upstream's comments work on one document at a time, the last to open, and on none once that one
 *  closes. So of the documents under this provider one is mounted, the last shown: it stays,
 *  connected, while the reader looks at a view that shows none, and leaves for the next. It is held
 *  by the place that draws it, since two views can draw the same document. */
export function DocumentHolder({ children }: { children: ReactNode }): ReactNode {
  const [held, hold] = useState<string | undefined>(undefined);
  const holder = useMemo(() => ({ held, hold }), [held]);
  return <HolderContext.Provider value={holder}>{children}</HolderContext.Provider>;
}

type DocumentProps = ComponentProps<typeof ArtifactDocument>;

/** What a document of the issue and the controls its view draws around it share: the version shown,
 *  whether its changes are marked, and the toolbar the document reports while it is mounted. */
export function useIssueDocument(
  issue: IssueDetails,
  artifact: Artifact | undefined,
  version: number | undefined
) {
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
    if (artifact !== undefined) openVersion(artifact, next);
  };
  const closed = isClosed(issue);
  const document: Omit<DocumentProps, "artifact"> = {
    ...item,
    isClosed: closed,
    onToolbarChange,
    onVersionChange,
    owner: { key: issue.key, kind: "issue" },
    showDiff,
    version,
  };
  return { closed, document, onVersionChange, setShowDiff, showDiff, toolbar };
}

/** Upstream's document, mounted while it is the one the page holds (`DocumentHolder`). */
export function HeldDocument({
  shown,
  ...document
}: DocumentProps & {
  /** Whether the view that draws it shows. */
  shown: boolean;
}): ReactNode {
  const { held, hold } = useContext(HolderContext);
  const place = useId();
  useLayoutEffect(() => {
    if (shown) hold(place);
  }, [shown, place, hold]);
  // Keyed, so another document in the same place is mounted anew.
  return held === place ? <ArtifactDocument key={document.artifact.id} {...document} /> : null;
}
