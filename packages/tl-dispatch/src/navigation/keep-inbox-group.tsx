import { type ReactNode, useContext, useMemo } from "react";
import {
  type Path,
  parsePath,
  type To,
  UNSAFE_NavigationContext,
  useLocation,
} from "react-router-dom";

const INBOX_PATH = "/";

/** `to`, with `?group=priority` added where it is the Inbox's address and names no group. */
function keepPriority(to: To): To {
  const path: Partial<Path> = typeof to === "string" ? parsePath(to) : to;
  if ((path.pathname ?? INBOX_PATH) !== INBOX_PATH) return to;
  const query = new URLSearchParams(path.search);
  if (query.has("group")) return to;
  query.set("group", "priority");
  return { ...path, search: `?${query}` };
}

/**
 * Keeps `?group=priority` on the Inbox's address when upstream's code replaces it. Upstream writes
 * the address with its own builder, which leaves out `group=priority`, its default; the new
 * Inbox's default is Needs you, so the selection's `?item=` would otherwise regroup the list.
 * Only a replace is kept: a link the reader follows pushes, and goes where it says.
 */
export function KeepInboxGroup({ children }: { children: ReactNode }): ReactNode {
  const context = useContext(UNSAFE_NavigationContext);
  const priority = new URLSearchParams(useLocation().search).get("group") === "priority";
  const value = useMemo(() => {
    if (!priority) return context;
    const { navigator } = context;
    const replace: typeof navigator.replace = (to, state, options) =>
      navigator.replace(keepPriority(to), state, options);
    return { ...context, navigator: { ...navigator, replace } };
  }, [context, priority]);
  return (
    <UNSAFE_NavigationContext.Provider value={value}>{children}</UNSAFE_NavigationContext.Provider>
  );
}
