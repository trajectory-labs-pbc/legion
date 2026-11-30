// Upstream's document editor, mounted in the read view's type: its root takes the UI package's
// Markdown classes, so the editor's body and the read view's are drawn by one stylesheet.
import {
  DocumentRuntime,
  type DocumentRuntimeValue,
} from "@upstream-dispatch/features/doc/runtime";
import { type ReactNode, useContext, useMemo } from "react";

/** The read view's sizes: a page's reading body, or a pane's compact one. */
type ReadingSize = "reading" | "compact";

/** Makes an editor whose root holds the read view's Markdown classes at `size`, then `create`'s
 *  editor in it. The root is the host's element, outside the editor's own DOM, so the editor
 *  never reads the classes back. */
function readingEditor<Options, Handle>(
  create: (root: HTMLElement, options: Options) => Promise<Handle>,
  size: ReadingSize
): (root: HTMLElement, options: Options) => Promise<Handle> {
  return (root, options) => {
    root.classList.add("legion-markdown");
    root.dataset.size = size;
    return create(root, options);
  };
}

/** The runtime of the documents inside it, with the editor `readingEditor` makes at `size` from
 *  the one around it. */
export function ReadingEditorProvider({
  children,
  size = "reading",
}: {
  children: ReactNode;
  size?: ReadingSize;
}): ReactNode {
  const around = useContext(DocumentRuntime);
  const value = useMemo<DocumentRuntimeValue>(
    () => ({ ...around, createEditor: readingEditor(around.createEditor, size) }),
    [around, size]
  );
  return <DocumentRuntime.Provider value={value}>{children}</DocumentRuntime.Provider>;
}
