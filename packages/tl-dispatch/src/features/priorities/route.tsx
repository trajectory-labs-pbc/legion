import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { listLayout, recordLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";
import { prioritiesQuery } from "@/upstream/queries";

const PrioritiesPage = lazyNamed(() => import("./page"), "PrioritiesPage");
// One priority is upstream's page until it is rebuilt: its title, owner and description written
// in place, the work advancing it in upstream's Issues table, and its history in the margin.
const PriorityPage = lazyNamed(
  () => import("@/upstream/views/priorities/priority"),
  "PriorityPage"
);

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
      // Upstream's page draws its own frame, and its margin.
      layout: recordLayout({ upstream: () => true }),
      prefetch: () => [prefetchOf(prioritiesQuery())],
    }),
  },
  views: ["features/priorities/**"],
} satisfies AppPage<typeof routes.priorities>;
