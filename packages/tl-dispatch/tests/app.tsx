// The app as the tests draw it. Apart from tests/react.ts, which every test reads, so that only a
// test that draws the app loads its route map.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { pages } from "@/app/routes";
import { createRouteTree, RouteProvider } from "@/navigation/route-tree";
import type { PageLayout } from "@/shell/page-layout";
import { MemoryNavigationProvider, type Move } from "./navigation";

// A feature's test draws the shell from here: the features are above the shell.
export { AppShell } from "@/shell/app-shell";
export { StatusCorner } from "@/shell/status-corner";
// A shell test reads the route map from here: the app is above the shell.
export { pages };

/** The page and route the app's route map gives an address. */
export const { pageAt } = createRouteTree<PageLayout, (typeof pages)[number]>(pages);

interface AppOptions {
  path?: string;
  client?: QueryClient;
  move?: Move;
  inbox?: ReactNode;
}

/** The app's pages, with `inbox` drawn as the Inbox page. */
function pagesWithInbox(inbox: ReactNode) {
  return pages.map((page) =>
    page.id === "inbox"
      ? { ...page, routes: { ...page.routes, home: { ...page.routes.home, element: inbox } } }
      : page
  );
}

/**
 * `element` inside the app's providers: its query client, a router held at `path` (`move` takes
 * it elsewhere) and the app's pages, with `inbox`, when given, drawn as the Inbox page.
 */
export function appTree(
  element: ReactNode,
  { path = "/", client = new QueryClient(), move, inbox }: AppOptions = {}
): ReactNode {
  return (
    <QueryClientProvider client={client}>
      <MemoryNavigationProvider move={move} path={path}>
        <RouteProvider pages={inbox === undefined ? pages : pagesWithInbox(inbox)}>
          {element}
        </RouteProvider>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  );
}

/** Draws `element` with the app's providers. */
export function renderApp(element: ReactNode, options: AppOptions = {}) {
  return render(appTree(element, options));
}
