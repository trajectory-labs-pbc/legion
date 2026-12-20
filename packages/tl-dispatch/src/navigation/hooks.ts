import { useMemo } from "react";
import {
  NavigationType,
  useLocation,
  useMatch,
  useNavigate,
  useNavigationType,
} from "react-router-dom";

import type { InboxListAddress } from "@/data/inbox/list";
import { continuesExpiredFollowing } from "@/upstream/routes";
import { type PageAddress, type PageSearch, pageHref, type RoutePath } from "./page-route";
import { isParamsOf, type ParamsProp, type PathParamName, type PathParams } from "./path";
import { routerPath } from "./router-path";
import { inboxAddress, inboxHref } from "./routes";

/** Where a move goes on a page: its params, required where its path binds any, and search. */
type PageTarget<Path extends string, Search extends string> = ParamsProp<Path> & {
  search?: PageSearch<Search>;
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

/** Whether the Inbox shows Done, which is upstream's whole Inbox under either flag. */
export function useDoneShown(): boolean {
  return useInboxAddress().show === "done";
}

/**
 * Narrows the Inbox to `next`, as upstream's does: in place of the history entry, so trying
 * filters leaves no trail for Back, and with the entry's state while the row stays the same.
 */
export function useInboxFilter(): (next: InboxListAddress) => void {
  const navigate = useNavigate();
  const { search, state } = useLocation();
  return (next) =>
    navigate(inboxHref(next), {
      replace: true,
      state: next.item === inboxAddress(search).item ? (state as unknown) : undefined,
    });
}

/** The address as text, for upstream's helpers that read it. */
export function useAddress(): PageAddress {
  const { pathname, search } = useLocation();
  return useMemo(() => ({ pathname, search }), [pathname, search]);
}

/** The history entry the shell is at. */
export interface PageEntry {
  key: string;
  continuesExpired: boolean;
}

/** The history entry the reader is at. A page's own replacement of its address that goes on
 *  with a following whose landing had ended is no page change for focus (upstream's AppShell). */
export function usePageEntry(): PageEntry {
  const location = useLocation();
  const replaced = useNavigationType() === NavigationType.Replace;
  return { key: location.key, continuesExpired: replaced && continuesExpiredFollowing(location) };
}
