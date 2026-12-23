import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

import { ArtifactDocument } from "@/upstream/widgets/artifact-document";

interface Holder {
  readonly held: string | undefined;
  readonly hold: (artifactId: string) => void;
}

const HolderContext = createContext<Holder>({ held: undefined, hold: () => {} });

/** Upstream's comments work on one document at a time, the last to open, and on none once that one
 *  closes. So of the documents under this provider one is mounted, the last shown: it stays,
 *  connected, while the reader looks at a view that shows none, and leaves for the next. */
export function DocumentHolder({ children }: { children: ReactNode }): ReactNode {
  const [held, hold] = useState<string | undefined>(undefined);
  const holder = useMemo(() => ({ held, hold }), [held]);
  return <HolderContext.Provider value={holder}>{children}</HolderContext.Provider>;
}

/** Upstream's document, mounted while it is the one the page holds (`DocumentHolder`). */
export function HeldDocument({
  shown,
  ...document
}: ComponentProps<typeof ArtifactDocument> & {
  /** Whether the view that draws it shows. */
  shown: boolean;
}): ReactNode {
  const { held, hold } = useContext(HolderContext);
  const { id } = document.artifact;
  useLayoutEffect(() => {
    if (shown) hold(id);
  }, [shown, id, hold]);
  return held === id ? <ArtifactDocument {...document} /> : null;
}
