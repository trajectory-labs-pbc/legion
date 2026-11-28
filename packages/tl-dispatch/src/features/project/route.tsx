import { lazyNamed } from "@/loading/lazy-named";
import { groupedListLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const ProjectIssuesPage = lazyNamed(() => import("./page"), "ProjectIssuesPage");
// The architecture and the documents stay upstream's until they are rebuilt.
const ProjectPage = lazyNamed(() => import("@/upstream/views/project"), "ProjectPage");

export const project = {
  id: "project",
  server: "upstream",
  routes: {
    overview: pageRoute({
      ...routes.project.overview,
      element: <ProjectIssuesPage page={routes.project.overview} />,
      layout: groupedListLayout,
    }),
    architecture: pageRoute({ ...routes.project.architecture, element: <ProjectPage /> }),
    issues: pageRoute({
      ...routes.project.issues,
      element: <ProjectIssuesPage page={routes.project.issues} />,
      layout: groupedListLayout,
    }),
    documents: pageRoute({ ...routes.project.documents, element: <ProjectPage /> }),
  },
  views: ["features/project/**", "features/architecture/**"],
} satisfies AppPage<typeof routes.project>;
