import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { listLayout, recordLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";
import { prioritiesQuery } from "@/upstream/queries";

const PrioritiesPage = lazyNamed(() => import("./page"), "PrioritiesPage");
const PriorityPage = lazyNamed(() => import("./page"), "PriorityPage");

export const priorities = {
  id: "priorities",
  server: "upstream",
  routes: {
    list: pageRoute({
      ...routes.priorities.list,
      element: <PrioritiesPage />,
      layout: listLayout,
      prefetch: () => [prefetchOf(prioritiesQuery())],
    }),
    priority: pageRoute({
      ...routes.priorities.priority,
      element: <PriorityPage />,
      layout: recordLayout({ side: "panel" }),
      prefetch: () => [prefetchOf(prioritiesQuery())],
    }),
  },
  views: ["features/priorities/**"],
} satisfies AppPage<typeof routes.priorities>;
