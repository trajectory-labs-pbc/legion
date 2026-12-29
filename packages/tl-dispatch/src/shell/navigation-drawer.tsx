import { lazyOverlay } from "@/loading/lazy-region";

export const NavigationDrawer = lazyOverlay(
  "the navigation",
  () => import("./navigation-drawer-view"),
  "NavigationDrawerView"
);
