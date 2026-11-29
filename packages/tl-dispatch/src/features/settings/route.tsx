import { lazyNamed } from "@/loading/lazy-named";
import { pageRoute } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";
import type { AppPage } from "@/shell/page-layout";

const SettingsPage = lazyNamed(() => import("./page"), "SettingsPage");

export const settings = {
  id: "settings",
  server: "upstream",
  routes: {
    settings: pageRoute({ ...routes.settings.settings, element: <SettingsPage /> }),
  },
  views: ["features/settings/**"],
} satisfies AppPage<typeof routes.settings>;
