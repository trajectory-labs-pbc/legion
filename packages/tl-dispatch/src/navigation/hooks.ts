import { useMemo } from "react";
import {
  NavigationType,
  useLocation,
  useMatch,
  useNavigate,
  useNavigationType,
} from "react-router-dom";

import type { InboxListAddress } from "@/data/inbox/list";
import { continuesExpiredFollowing, inboxSignInAddress } from "@/upstream/routes";
import { type PageAddress, type PageSearch, pageHref, type RoutePath } from "./page-route";
import { isParamsOf, type ParamsProp, type PathParamName, type PathParams } from "./path";
import {
  rememberedAfter,
  remembersView,
  useRememberedView,
  withRemembered,
} from "./remembered-view";
import { routerPath } from "./router-path";
import { inboxAddress, inboxHref, routes } from "./routes";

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

/** The Inbox's address, as the new Inbox reads it (`inboxAddress`). One that says nothing shows
 *  the filters, sort and grouping the reader last chose (INB-392). */
export function useInboxAddress(): InboxListAddress {
  const { search } = useLocation();
  const [remembered] = useRememberedView();
  return useMemo(() => {
    const address = inboxAddress(search);
    return inboxHref(address) === routes.inbox.home.path
      ? withRemembered(address, remembered)
      : address;
  }, [search, remembered]);
}

/** Whether the Inbox shows Done, which is upstream's whole Inbox under either flag. */
export function useDoneShown(): boolean {
  return inboxAddress(useLocation().search).show === "done";
}

/**
 * Narrows the Inbox to `next`, as upstream's does: in place of the history entry, so trying
 * filters leaves no trail for Back, and with the entry's state while the row stays the same. It
 * remembers each filter, sort and grouping the reader changes.
 */
export function useInboxFilter(): (next: InboxListAddress) => void {
  const navigate = useNavigate();
  const { state } = useLocation();
  const address = useInboxAddress();
  const [remembered, remember] = useRememberedView();
  return (next) => {
    const kept = rememberedAfter(remembered, address, next);
    remember(kept);
    const href = inboxHref(next);
    // An address that says nothing would take the remembered view, so this one says it is the Inbox.
    const plain = href === routes.inbox.home.path && remembersView(kept);
    navigate(plain ? inboxHref({ ...next, show: "inbox" }) : href, {
      replace: true,
      state: next.item === address.item ? (state as unknown) : undefined,
    });
  };
}

/** The address as text, for upstream's helpers that read it. */
export function useAddress(): PageAddress {
  const { pathname, search } = useLocation();
  return useMemo(() => ({ pathname, search }), [pathname, search]);
}

/** The server's address that signs a person in and brings them back to the page they are at. */
export function useSignInHref(): string {
  const { pathname, search, state } = useLocation();
  const next = inboxSignInAddress(pathname, search, state);
  return `/auth/start?${new URLSearchParams({ next })}`;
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
