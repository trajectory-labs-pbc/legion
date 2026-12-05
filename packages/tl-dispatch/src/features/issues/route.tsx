import { issueProjectsQuery, openIssuesQuery, pinnedIssuesQuery } from "@/data/issues/reads";
import { prefetchOf } from "@/data/prefetch";
import { sessionQuery } from "@/data/session";
import { lazyNamed } from "@/loading/lazy-named";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const IssuesPage = lazyNamed(() => import("./page"), "IssuesPage");

export const issues = {
  id: "issues",
  server: "fork",
  routes: {
    // The list meets the panel's edges and scrolls in itself.
    list: pageRoute({
      ...routes.issues.list,
      element: <IssuesPage />,
      layout: { flush: true, fillsViewport: true },
      // The open issues' store, the reader, their pins and the projects' names.
      prefetch: () => [
        prefetchOf(openIssuesQuery()),
        prefetchOf(sessionQuery()),
        prefetchOf(pinnedIssuesQuery()),
        prefetchOf(issueProjectsQuery()),
      ],
    }),
  },
  // Upstream has no such page.
  views: [],
} satisfies AppPage<typeof routes.issues>;
