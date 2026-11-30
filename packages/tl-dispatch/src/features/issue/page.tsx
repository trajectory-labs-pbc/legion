import type { ReactNode } from "react";
import { IssuePage } from "@/upstream/views/issue";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";

/** Upstream's issue page, whose documents (its spec and its other documents) are edited in the
 *  read view's type (`ReadingEditorProvider`). */
export function IssueRoutePage(): ReactNode {
  return (
    <ReadingEditorProvider>
      <IssuePage />
    </ReadingEditorProvider>
  );
}
