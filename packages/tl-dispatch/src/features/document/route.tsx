import { lazyNamed } from "@/loading/lazy-named";
import { opensEditor } from "@/navigation/document-mode";
import { recordLayout, upstreamLayout } from "@/navigation/page";
import { type PageAddress, pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const DocumentPage = lazyNamed(() => import("./page"), "DocumentRoutePage");

/** The read view is rebuilt and frames itself (FR4); the editor is upstream's, in upstream's
 *  frame. */
function documentLayout(address: PageAddress) {
  const search = new URLSearchParams(address.search);
  const editing = opensEditor({
    mode: search.get("mode"),
    comment: search.get("comment"),
    version: search.get("version"),
  });
  return editing ? upstreamLayout(address) : recordLayout(address);
}

export const projectDocument = {
  id: "document",
  server: "upstream",
  routes: {
    document: pageRoute({
      ...routes.document.document,
      element: <DocumentPage />,
      layout: documentLayout,
    }),
  },
  views: ["features/document/**"],
} satisfies AppPage<typeof routes.document>;
