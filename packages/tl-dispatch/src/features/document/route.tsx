import { lazyNamed } from "@/loading/lazy-named";
import { opensEditor } from "@/navigation/document-mode";
import { recordLayout } from "@/navigation/page";
import { type PageAddress, pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const DocumentPage = lazyNamed(() => import("./page"), "DocumentRoutePage");

/** Whether the address opens upstream's editor, which keeps upstream's frame; the read view is
 *  rebuilt and frames itself (FR4). */
function editsDocument(address: PageAddress): boolean {
  const search = new URLSearchParams(address.search);
  return opensEditor({
    mode: search.get("mode"),
    comment: search.get("comment"),
    version: search.get("version"),
  });
}

export const projectDocument = {
  id: "document",
  server: "upstream",
  routes: {
    document: pageRoute({
      ...routes.document.document,
      element: <DocumentPage />,
      layout: recordLayout({ side: "outline", upstream: editsDocument }),
    }),
  },
  views: ["features/document/**"],
} satisfies AppPage<typeof routes.document>;
