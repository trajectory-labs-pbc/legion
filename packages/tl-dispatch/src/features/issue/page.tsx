import type { ReactNode } from "react";
import { lazyNamed } from "@/loading/lazy-named";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";

// Upstream's issue page keeps a chunk of its own, named for its seam file (`issue-<hash>.js`).
const IssuePage = lazyNamed(() => import("@/upstream/views/issue"), "IssuePage");

/** Upstream's issue page, whose documents (its spec and its other documents) are edited in the
 *  read view's type (`ReadingEditorProvider`). */
export function IssueRoutePage(): ReactNode {
  return (
    <ReadingEditorProvider>
      <IssuePage />
    </ReadingEditorProvider>
  );
}
