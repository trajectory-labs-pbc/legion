import { type ReactNode, useContext, useMemo } from "react";
import {
  type Path,
  parsePath,
  type To,
  UNSAFE_NavigationContext,
  useLocation,
} from "react-router-dom";

import { buildInboxPath, parseInboxSearch } from "@/upstream/routes";
import { routes } from "./routes";

/** The Inbox's address in upstream's form, but for the row it selects and its grouping. */
function sameView(search: string): string {
  return buildInboxPath({ ...parseInboxSearch(search), group: undefined, item: undefined });
}

/** `to` with `?group=priority` added, where it is `search`'s Inbox address but for `?item=`. */
function keepPriority(to: To, search: string): To {
  const path: Partial<Path> = typeof to === "string" ? parsePath(to) : to;
  const query = new URLSearchParams(path.search);
  const written = path.search ?? "";
  if (
    path.pathname !== routes.inbox.home.path ||
    query.has("group") ||
    parseInboxSearch(written).item === parseInboxSearch(search).item ||
    sameView(written) !== sameView(search)
  ) {
    return to;
  }
  query.set("group", "priority");
  return { ...path, search: `?${query}` };
}

/**
 * Keeps `?group=priority` when upstream's code moves the Inbox's selection. Upstream writes the
 * address with its own builder, which leaves out `group=priority`, its default; the new Inbox's
 * default is Needs you, so writing `?item=` would otherwise regroup the list. A write, a replace
 * or the push that opens a row below 1024 px, is kept when it moves `?item=` and changes nothing
 * else upstream reads; every other write goes where it says, as Display's Needs you.
 */
export function KeepInboxGroup({ children }: { children: ReactNode }): ReactNode {
  const context = useContext(UNSAFE_NavigationContext);
  const { search } = useLocation();
  const priority = new URLSearchParams(search).get("group") === "priority";
  const value = useMemo(() => {
    if (!priority) return context;
    const { navigator } = context;
    const replace: typeof navigator.replace = (to, state, options) =>
      navigator.replace(keepPriority(to, search), state, options);
    const push: typeof navigator.push = (to, state, options) =>
      navigator.push(keepPriority(to, search), state, options);
    return { ...context, navigator: { ...navigator, push, replace } };
  }, [context, priority, search]);
  return (
    <UNSAFE_NavigationContext.Provider value={value}>{children}</UNSAFE_NavigationContext.Provider>
  );
}
