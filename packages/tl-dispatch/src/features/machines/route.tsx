import { prefetchOf } from "@/data/prefetch";
import { lazyNamed } from "@/loading/lazy-named";
import { listLayout, recordLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";
import { agentsQuery } from "@/upstream/queries";

const MachinesPage = lazyNamed(() => import("./page"), "MachinesPage");
const MachinePage = lazyNamed(() => import("./page"), "MachinePage");

export const machines = {
  id: "machines",
  server: "upstream",
  routes: {
    list: pageRoute({
      ...routes.machines.list,
      element: <MachinesPage />,
      layout: listLayout,
      prefetch: () => [prefetchOf(agentsQuery())],
    }),
    machine: pageRoute({
      ...routes.machines.machine,
      element: <MachinePage />,
      layout: recordLayout({ side: "panel" }),
      prefetch: () => [prefetchOf(agentsQuery())],
    }),
  },
  views: ["features/machines/**"],
} satisfies AppPage<typeof routes.machines>;
