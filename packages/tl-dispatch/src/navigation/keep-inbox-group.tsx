import { createContext, type ReactNode, useContext, useMemo } from "react";
import {
  type NavigateFunction,
  type Path,
  parsePath,
  type To,
  UNSAFE_NavigationContext,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { buildInboxPath, parseInboxSearch } from "@/upstream/routes";
import { routes } from "./routes";

const UnkeptNavigate = createContext<NavigateFunction | null>(null);

/** The new Inbox's own moves, which `KeepInboxGroup` leaves as they are: their address already
 *  names its grouping (`inboxHref`). */
export function useInboxNavigate(): NavigateFunction {
  const navigate = useNavigate();
  return useContext(UnkeptNavigate) ?? navigate;
}

/** The Inbox's address in upstream's form, but for the row it selects and its grouping. */
function sameView(route: ReturnType<typeof parseInboxSearch>): string {
  return buildInboxPath({ ...route, group: undefined, item: undefined });
}

/** `to` with `?group=priority` added, where at most its `?item=` differs from `search`'s Inbox
 *  address. A push is kept only where it names a row, as upstream's push that opens one below
 *  1024 px. */
function keepPriority(to: To, search: string, push: boolean): To {
  const path: Partial<Path> = typeof to === "string" ? parsePath(to) : to;
  const query = new URLSearchParams(path.search);
  const written = parseInboxSearch(path.search ?? "");
  if (
    path.pathname !== routes.inbox.home.path ||
    query.has("group") ||
    (push && written.item === undefined) ||
    sameView(written) !== sameView(parseInboxSearch(search))
  ) {
    return to;
  }
  query.set("group", "priority");
  return { ...path, search: `?${query}` };
}

/**
 * Keeps `?group=priority` when upstream's code moves the Inbox's selection. Upstream writes the
 * address with its own builder, which leaves out `group=priority`, its default; the new Inbox's
 * default is Needs you, so writing `?item=` would otherwise regroup the list. Only upstream's
 * writes that change nothing else it reads are kept; the new Inbox's own (`useInboxNavigate`)
 * go where they say.
 */
export function KeepInboxGroup({ children }: { children: ReactNode }): ReactNode {
  const context = useContext(UNSAFE_NavigationContext);
  // Read above the provider below, so it moves through the router's own navigator.
  const unkept = useNavigate();
  const { search } = useLocation();
  const priority = new URLSearchParams(search).get("group") === "priority";
  const value = useMemo(() => {
    if (!priority) return context;
    const { navigator } = context;
    const replace: typeof navigator.replace = (to, state, options) =>
      navigator.replace(keepPriority(to, search, false), state, options);
    const push: typeof navigator.push = (to, state, options) =>
      navigator.push(keepPriority(to, search, true), state, options);
    return { ...context, navigator: { ...navigator, push, replace } };
  }, [context, priority, search]);
  return (
    <UnkeptNavigate.Provider value={unkept}>
      <UNSAFE_NavigationContext.Provider value={value}>
        {children}
      </UNSAFE_NavigationContext.Provider>
    </UnkeptNavigate.Provider>
  );
}
