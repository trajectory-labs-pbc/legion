import type { ReactNode } from "react";
import type { PrefetchClient } from "@/data/prefetch";

import { fillPath, type PathParams } from "./path";

/** The search keys a page reads, each optional. */
export type PageSearch<Search extends string> = { readonly [Key in Search]?: string };

/** The search keys a move writes: a list writes its key once for each value, in its order, as a
 *  repeatable filter is written (`?repo=a&repo=b`). */
export type PageSearchValues<Search extends string> = {
  readonly [Key in Search]?: string | readonly string[];
};

/** A read a page makes first, which a link may start before the page opens. */
export interface Prefetch {
  start(client: PrefetchClient): Promise<void>;
}

/** The address a route is open at, as text: upstream's parsers read it. */
export interface PageAddress {
  readonly pathname: string;
  readonly search: string;
}

/** An address of a page: its path in navigation's grammar (`path.ts`) and its search keys. */
export interface RoutePath<Path extends string = string, Search extends string = string> {
  readonly path: Path;
  readonly search?: readonly Search[];
}

/** Keeps the path and the search keys as literals, so links to the address are typed. */
export function routePath<const Path extends string, const Search extends string = never>(
  route: RoutePath<Path, Search>
): RoutePath<Path, Search> {
  return route;
}

/**
 * A route of a page: its address, what it draws, its first reads, and its layout, which is the
 * app's to define and to read.
 */
export interface PageRoute<
  Path extends string = string,
  Search extends string = string,
  Layout = unknown,
> extends RoutePath<Path, Search> {
  readonly element: ReactNode;
  prefetch?(params: PathParams<Path>): readonly Prefetch[];
  readonly layout?: Layout | ((address: PageAddress) => Layout);
}

/** The layout a route declares for the address, if it declares one. */
export function layoutAt<Layout>(
  route: PageRoute<string, string, Layout>,
  address: PageAddress
): Layout | undefined {
  const { layout } = route;
  return isLayoutOf(layout) ? layout(address) : layout;
}

/** Whether a route's layout is made from the address. A layout itself is data, never a function. */
function isLayoutOf<Layout>(
  layout: Layout | ((address: PageAddress) => Layout)
): layout is (address: PageAddress) => Layout {
  return typeof layout === "function";
}

/** Keeps the path and the search keys as literals, so links to the route are typed. */
export function pageRoute<
  const Path extends string,
  const Search extends string = never,
  Layout = never,
>(route: PageRoute<Path, Search, Layout>): PageRoute<Path, Search, Layout> {
  return route;
}

/**
 * The address of a route: its params filled, encoded, and its search keys in the route's order.
 * The keys are typed from the route; a param its path binds and the call leaves out throws.
 */
export function pageHref<Path extends string, Search extends string>(
  page: RoutePath<Path, Search>,
  params?: PathParams<Path>,
  search?: PageSearchValues<Search>
): string {
  const path = fillPath(page.path, params ?? {});
  const query = new URLSearchParams();
  for (const key of page.search ?? []) {
    const value = search?.[key];
    if (typeof value === "string") query.set(key, value);
    else for (const one of value ?? []) query.append(key, one);
  }
  const text = query.toString();
  return text === "" ? path : `${path}?${text}`;
}
