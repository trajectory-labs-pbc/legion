import { lazyNamed } from "@/loading/lazy-named";
import { flushLayout } from "@/navigation/page";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const SettingsPage = lazyNamed(() => import("./page"), "SettingsPage");

export const settings = {
  id: "settings",
  server: "upstream",
  routes: {
    // In the frame (FR3, FR4): the header bar stays, and only the body under it scrolls.
    settings: pageRoute({
      ...routes.settings.settings,
      element: <SettingsPage />,
      layout: flushLayout,
    }),
  },
  views: ["features/settings/**"],
} satisfies AppPage<typeof routes.settings>;
