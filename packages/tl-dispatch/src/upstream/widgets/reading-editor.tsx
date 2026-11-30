// Upstream's document editor, mounted in the read view's type: its root takes the UI package's
// Markdown classes, so the editor's body and the read view's are drawn by one stylesheet.
import {
  DocumentRuntime,
  type DocumentRuntimeValue,
} from "@upstream-dispatch/features/doc/runtime";
import { type ReactNode, useContext, useMemo } from "react";

/** Makes an editor whose root holds the reading body's Markdown classes, then `create`'s editor in
 *  it. The root is the host's element, outside the editor's own DOM, so the editor never reads
 *  the classes back. */
function readingEditor<Options, Handle>(
  create: (root: HTMLElement, options: Options) => Promise<Handle>
): (root: HTMLElement, options: Options) => Promise<Handle> {
  return (root, options) => {
    root.classList.add("legion-markdown");
    root.dataset.size = "reading";
    return create(root, options);
  };
}

/** The runtime of the documents inside it, with the editor `readingEditor` makes from the one
 *  around it. */
export function ReadingEditorProvider({ children }: { children: ReactNode }): ReactNode {
  const around = useContext(DocumentRuntime);
  const value = useMemo<DocumentRuntimeValue>(
    () => ({ ...around, createEditor: readingEditor(around.createEditor) }),
    [around]
  );
  return <DocumentRuntime.Provider value={value}>{children}</DocumentRuntime.Provider>;
}
