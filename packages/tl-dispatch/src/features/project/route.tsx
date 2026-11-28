import { lazyNamed } from "@/loading/lazy-named";
import { flushLayout } from "@/navigation/page";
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
      layout: flushLayout,
    }),
    architecture: pageRoute({ ...routes.project.architecture, element: <ProjectPage /> }),
    issues: pageRoute({
      ...routes.project.issues,
      element: <ProjectIssuesPage page={routes.project.issues} />,
      layout: flushLayout,
    }),
    documents: pageRoute({ ...routes.project.documents, element: <ProjectPage /> }),
  },
  views: ["features/project/**", "features/architecture/**"],
} satisfies AppPage<typeof routes.project>;
