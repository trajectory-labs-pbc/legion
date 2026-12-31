import { lazyNamed } from "@/loading/lazy-named";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const KeptEditsPage = lazyNamed(() => import("@/upstream/views/unsent-edits"), "KeptEditsPage");

export const unsentEdits = {
  id: "unsent-edits",
  server: "upstream",
  routes: {
    list: pageRoute({ ...routes["unsent-edits"].list, element: <KeptEditsPage /> }),
    document: pageRoute({ ...routes["unsent-edits"].document, element: <KeptEditsPage /> }),
  },
  views: ["features/kept-edits/KeptEditsPage.tsx"],
} satisfies AppPage<(typeof routes)["unsent-edits"]>;
