import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { listLayout, recordLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";
import { prioritiesQuery } from "@/upstream/queries";

// One import for both pages: each import names the chunk's dependencies again in the entry.
const page = () => import("./page");
const PrioritiesPage = lazyNamed(page, "PrioritiesPage");
const PriorityPage = lazyNamed(page, "PriorityPage");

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
