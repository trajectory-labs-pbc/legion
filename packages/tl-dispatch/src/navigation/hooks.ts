import { useCallback, useMemo } from "react";
import { useLocation, useMatch, useNavigate } from "react-router-dom";

import { capSearchQuery } from "@/data/inbox/empty-list";
import type { InboxListAddress } from "@/data/inbox/list";
import {
  type PageAddress,
  type PageSearch,
  type PageSearchValues,
  pageHref,
  type RoutePath,
} from "./page-route";
import { isParamsOf, type ParamsProp, type PathParamName, type PathParams } from "./path";
import { routerPath } from "./router-path";
import { inboxAddress } from "./routes";

/** Where a move goes on a page: its params, required where its path binds any, and search. */
type PageTarget<Path extends string, Search extends string> = ParamsProp<Path> & {
  search?: PageSearchValues<Search>;
  replace?: boolean;
};

type PageNavigate = <Path extends string, Search extends string>(
  page: RoutePath<Path, Search>,
  ...target: [PathParamName<Path>] extends [never]
    ? [target?: PageTarget<Path, Search>]
    : [target: PageTarget<Path, Search>]
) => void;

/** Moves to a page, typed from its route. */
export function usePageNavigate(): PageNavigate {
  const navigate = useNavigate();
  return useMemo<PageNavigate>(
    () =>
      (page, ...[target]) =>
        navigate(pageHref(page, target?.params, target?.search), { replace: target?.replace }),
    [navigate]
  );
}

/** The address's fragment without its `#`, such as the heading a link names, and a way to
 *  replace it where the page is, with no new history entry. */
export function useAddressHash(): readonly [string, (hash: string) => void] {
  const { hash, pathname, search } = useLocation();
  const navigate = useNavigate();
  const replace = useCallback(
    (next: string) => void navigate({ pathname, search, hash: next }, { replace: true }),
    [navigate, pathname, search]
  );
  let named = hash.replace(/^#/, "");
  try {
    named = decodeURIComponent(named);
  } catch {
    // A fragment that is not percent-encoded text names itself.
  }
  return [named, replace] as const;
}

/** Moves to an address that upstream wrote, such as a search hit's `href`. */
export function useNavigateHref(): (href: string) => void {
  const navigate = useNavigate();
  return useCallback((href: string) => void navigate(href), [navigate]);
}

/** The params of the page the address is on. Called on another page, it throws. */
export function usePageParams<Path extends string>(
  page: RoutePath<Path, string>
): PathParams<Path> {
  const match = useMatch(routerPath(page.path));
  if (match === null || !isParamsOf(page.path, match.params)) {
    throw new Error(`usePageParams: the address is not on ${page.path}`);
  }
  return match.params;
}

/** The search keys the page reads, from the address. Called on another page, it throws. */
export function usePageSearch<Search extends string>(
  page: RoutePath<string, Search>
): PageSearch<Search> {
  const match = useMatch(routerPath(page.path));
  const { search } = useLocation();
  const values = useMemo(() => {
    const query = new URLSearchParams(search);
    const values: Partial<Record<Search, string>> = {};
    for (const key of page.search ?? []) {
      const value = query.get(key);
      if (value !== null) values[key] = value;
    }
    return values;
  }, [page, search]);
  if (match === null) throw new Error(`usePageSearch: the address is not on ${page.path}`);
  return values;
}

/** The Inbox's address, as the new Inbox reads it (`inboxAddress`). */
export function useInboxAddress(): InboxListAddress {
  const { search } = useLocation();
  return useMemo(() => inboxAddress(search), [search]);
}

/** One key of the address, and the move that sets it or, with undefined, removes it, in place. */
function useAddressKey(
  key: string
): readonly [string | undefined, (value: string | undefined) => void] {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const value = new URLSearchParams(search).get(key) ?? undefined;
  const write = useCallback(
    (next: string | undefined) => {
      const query = new URLSearchParams(search);
      if (next === undefined) query.delete(key);
      else query.set(key, next);
      const text = query.toString();
      navigate(text === "" ? pathname : `${pathname}?${text}`, { replace: true });
    },
    [key, navigate, pathname, search]
  );
  return [value, write];
}

/** The Inbox's open row (`?item=`), and the move that opens another or closes it, in place. */
export function useInboxItem(): readonly [string | undefined, (item: string | undefined) => void] {
  return useAddressKey("item");
}

/**
 * The Inbox's search text (`?q=`) as the address holds it, past the cap too (INB-12), and the
 * move that writes what the box types: cut to the cap, over the address's entry (INB-18), and
 * nothing at all when the cut text is the address's already (INB-71).
 */
export function useInboxSearch(): readonly [string, (typed: string) => void] {
  const [q = "", write] = useAddressKey("q");
  const type = (typed: string) => {
    const next = capSearchQuery(typed);
    if (next !== q) write(next === "" ? undefined : next);
  };
  return [q, type];
}

/**
 * The address's search, and the move that writes `next` in its place on the same path: over the
 * address's entry, or as a new one with `push`. A key the page does not name stays as it was,
 * since the caller edits a copy of what it read.
 */
export function useAddressSearch(): readonly [
  URLSearchParams,
  (next: URLSearchParams, options?: { push?: boolean }) => void,
] {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const write = useCallback(
    (next: URLSearchParams, { push = false }: { push?: boolean } = {}) => {
      const text = next.toString();
      navigate(text === "" ? pathname : `${pathname}?${text}`, { replace: !push });
    },
    [navigate, pathname]
  );
  return [params, write];
}

/** The address as text, for upstream's helpers that read it. */
export function useAddress(): PageAddress {
  const { pathname, search } = useLocation();
  return useMemo(() => ({ pathname, search }), [pathname, search]);
}
