import { lazyNamed } from "@/loading/lazy-named";
import { dashboardLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

// One import for both pages: each import names the chunk's dependencies again in the entry.
const page = () => import("./page");
const DeliveryPage = lazyNamed(page, "DeliveryPage");
const PipelinePage = lazyNamed(page, "PipelinePage");

export const delivery = {
  id: "delivery",
  server: "upstream",
  routes: {
    delivery: pageRoute({
      ...routes.delivery.delivery,
      element: <DeliveryPage />,
      layout: dashboardLayout,
    }),
    pipeline: pageRoute({
      ...routes.delivery.pipeline,
      element: <PipelinePage />,
      layout: dashboardLayout,
    }),
  },
  views: ["features/delivery/**"],
} satisfies AppPage<typeof routes.delivery>;
