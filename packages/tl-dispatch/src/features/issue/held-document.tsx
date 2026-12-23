import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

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

/** Upstream's document, mounted while it is the one the page holds (`DocumentHolder`). */
export function HeldDocument({
  shown,
  ...document
}: ComponentProps<typeof ArtifactDocument> & {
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
