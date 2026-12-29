import { createContext, type ReactNode, useContext, useMemo } from "react";
import { matchRoutes, type RouteObject, useLocation, useRoutes } from "react-router-dom";

import { layoutAt, type PageRoute } from "./page-route";
import { routerPath } from "./router-path";

interface RoutedPage<Layout> {
  readonly routes: Readonly<Record<string, PageRoute<string, string, Layout>>>;
}

interface CurrentPage<Page, Layout> {
  page: Page;
  route: PageRoute<string, string, Layout>;
  params: Readonly<Record<string, string | undefined>>;
  layout: Layout | undefined;
}

interface RouteTree<Page, Layout> {
  routes: RouteObject[];
  pageAt(pathname: string, search?: string): CurrentPage<Page, Layout> | undefined;
}

export function createRouteTree<Layout, Page extends RoutedPage<Layout>>(
  pages: readonly Page[]
): RouteTree<Page, Layout> {
  type Routed = Pick<CurrentPage<Page, Layout>, "page" | "route">;
  const routes: RouteObject[] = pages.flatMap((page) =>
    Object.values(page.routes).map((route) => ({
      path: routerPath(route.path),
      element: route.element,
      handle: { page, route } satisfies Routed,
    }))
  );
  return {
    routes,
    pageAt(pathname, search = "") {
      const match = matchRoutes(routes, pathname)?.at(-1);
      if (match === undefined) return undefined;
      const { page, route } = match.route.handle as Routed;
      return { page, route, params: match.params, layout: layoutAt(route, { pathname, search }) };
    },
  };
}

// The app's one route tree. Its readers name the page and layout types the app gave it.
const TreeContext = createContext<RouteTree<unknown, unknown> | undefined>(undefined);

export function RouteProvider({
  pages,
  children,
}: {
  pages: readonly RoutedPage<unknown>[];
  children: ReactNode;
}) {
  const tree = useMemo(() => createRouteTree(pages), [pages]);
  return <TreeContext.Provider value={tree}>{children}</TreeContext.Provider>;
}

export function useRouteTree<Page = unknown, Layout = unknown>(): RouteTree<Page, Layout> {
  const tree = useContext(TreeContext);
  if (tree === undefined) throw new Error("a route is read outside the app's RouteProvider");
  return tree as RouteTree<Page, Layout>;
}

export const PageRoutes = (): ReactNode => useRoutes(useRouteTree().routes);

export function useCurrentRoute<Layout, Page = RoutedPage<Layout>>():
  | CurrentPage<Page, Layout>
  | undefined {
  const tree = useRouteTree<Page, Layout>();
  const { pathname, search } = useLocation();
  return useMemo(() => tree.pageAt(pathname, search), [tree, pathname, search]);
}
