import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

import { usePageParams, usePageSearch } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { DocumentPage as UpstreamDocumentPage } from "@/upstream/views/document";

import { DocumentReadView } from "./read-view";

/**
 * A project document. It opens in the read view; `?mode=edit` opens upstream's live editor on the
 * same address, and so do the addresses that name what only the editor shows: a comment
 * (`?comment=`) and an earlier version (`?version=`).
 */
export function DocumentRoutePage(): ReactNode {
  const { key, slug } = usePageParams(routes.document.document);
  const search = usePageSearch(routes.document.document);
  const editing =
    search.mode === "edit" || search.comment !== undefined || search.version !== undefined;
  if (!editing) return <DocumentReadView key={`${key}/${slug}`} project={key} slug={slug} />;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-3">
        <Text size="caption" tone="muted">
          Editing
        </Text>
        <PageLink page={routes.document.document} params={{ key, slug }}>
          <Text size="caption" weight="medium">
            Back to reading
          </Text>
        </PageLink>
      </div>
      <UpstreamDocumentPage />
    </div>
  );
}
