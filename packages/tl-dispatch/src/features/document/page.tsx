import type { ReactNode } from "react";
import { useDocumentRead } from "@/data/document-read";
import { opensEditor } from "@/navigation/document-mode";
import { usePageParams, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { DocumentBreadcrumb } from "@/parts/refs";
import { DocumentPage as UpstreamDocumentPage } from "@/upstream/views/document";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";
import { DocumentReadView } from "./read-view";

/** The editor's way back, named from the read the editor shares. */
function EditingBreadcrumb({ project, slug }: { project: string; slug: string }): ReactNode {
  const read = useDocumentRead(project, slug);
  return (
    <DocumentBreadcrumb
      editing
      name={read.state === "ready" ? read.data.name : undefined}
      project={project}
      slug={slug}
    />
  );
}

/**
 * A project document. It opens in the read view; `?mode=edit` opens upstream's live editor on the
 * same address, and so do the addresses that name what only the editor shows: a comment
 * (`?comment=`) and an earlier version (`?version=`). Over the editor, the breadcrumb is the way
 * back: its document step opens the read view (IV4). The editor's body is drawn in the read
 * view's type (`ReadingEditorProvider`).
 */
export function DocumentRoutePage(): ReactNode {
  const { key, slug } = usePageParams(routes.document.document);
  const search = usePageSearch(routes.document.document);
  const editing = opensEditor(search);
  if (!editing) return <DocumentReadView key={`${key}/${slug}`} project={key} slug={slug} />;
  return (
    <div className="flex flex-col gap-4">
      <EditingBreadcrumb project={key} slug={slug} />
      <ReadingEditorProvider>
        <UpstreamDocumentPage />
      </ReadingEditorProvider>
    </div>
  );
}
