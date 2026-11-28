import { type ReactNode, useContext, useMemo } from "react";
import {
  type Path,
  parsePath,
  type To,
  UNSAFE_NavigationContext,
  useLocation,
} from "react-router-dom";

import { routes } from "./routes";

/** An address's keys, but for the row it selects and its grouping. */
function sameView(query: URLSearchParams): string {
  const rest = new URLSearchParams(query);
  rest.delete("item");
  rest.delete("group");
  rest.sort();
  return rest.toString();
}

/** `to` with `?group=priority` added, where it is `search`'s Inbox address apart from `?item=`. */
function keepPriority(to: To, search: string): To {
  const path: Partial<Path> = typeof to === "string" ? parsePath(to) : to;
  const query = new URLSearchParams(path.search);
  const current = new URLSearchParams(search);
  if (
    path.pathname !== routes.inbox.home.path ||
    query.has("group") ||
    sameView(query) !== sameView(current)
  ) {
    return to;
  }
  query.set("group", "priority");
  return { ...path, search: `?${query}` };
}

/**
 * Keeps `?group=priority` when upstream's code moves the Inbox's selection. Upstream writes the
 * address with its own builder, which leaves out `group=priority`, its default; the new Inbox's
 * default is Needs you, so writing `?item=` would otherwise regroup the list. Only a replace that
 * changes nothing but `?item=` is kept; every other write goes where it says.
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
    return { ...context, navigator: { ...navigator, replace } };
  }, [context, priority, search]);
  return (
    <UNSAFE_NavigationContext.Provider value={value}>{children}</UNSAFE_NavigationContext.Provider>
  );
}
