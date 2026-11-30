import { lazyNamed } from "@/loading/lazy-named";
import { listLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const ProjectPage = lazyNamed(() => import("./page"), "ProjectPage");

export const project = {
  id: "project",
  server: "upstream",
  routes: {
    overview: pageRoute({
      ...routes.project.overview,
      element: <ProjectPage page={routes.project.overview} />,
      layout: listLayout,
    }),
    architecture: pageRoute({
      ...routes.project.architecture,
      element: <ProjectPage page={routes.project.architecture} tab="architecture" />,
      layout: listLayout,
    }),
    issues: pageRoute({
      ...routes.project.issues,
      element: <ProjectPage page={routes.project.issues} tab="issues" />,
      layout: listLayout,
    }),
    documents: pageRoute({
      ...routes.project.documents,
      element: <ProjectPage page={routes.project.documents} tab="documents" />,
      layout: listLayout,
    }),
  },
  views: ["features/project/**", "features/architecture/**"],
} satisfies AppPage<typeof routes.project>;
