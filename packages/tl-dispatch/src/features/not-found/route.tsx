import { lazyNamed } from "@/loading/lazy-named";
import { flushLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

// Lazy for the entry's budget: until it arrives, the route's skeleton is the first paint (ES4).
const NotFoundPage = lazyNamed(() => import("./page"), "NotFoundPage");

export const notFound = {
  id: "not-found",
  server: "fork",
  routes: {
    any: pageRoute({ ...routes["not-found"].any, element: <NotFoundPage />, layout: flushLayout }),
  },
  // Upstream's own pages still draw NotFoundPage.tsx, so the shell keeps it (src/views.ts).
  views: [],
} satisfies AppPage<(typeof routes)["not-found"]>;
