import { createContext, type ReactNode, useContext, useMemo, useRef } from "react";
import {
  type Path,
  parsePath,
  type To,
  UNSAFE_NavigationContext,
  useLocation,
} from "react-router-dom";

import { buildInboxPath, parseInboxSearch } from "@/upstream/routes";
import { routes } from "./routes";

/** Runs a write of the new Inbox's own, which `KeepInboxGroup` leaves as it is. */
type OwnWrite = (write: () => void) => void;

const OwnWriteContext = createContext<OwnWrite>((write) => write());

/** For the new Inbox's own writers: their address already names its grouping. */
export const useOwnInboxWrite = (): OwnWrite => useContext(OwnWriteContext);

/** The Inbox's address in upstream's form, but for the row it selects and its grouping. */
function sameView(route: ReturnType<typeof parseInboxSearch>): string {
  return buildInboxPath({ ...route, group: undefined, item: undefined });
}

/** `to` with `?group=priority` added, where it is `search`'s Inbox address but for `?item=`.
 *  A push is kept only where it names a row, as upstream's push that opens one below 1024 px. */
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
 * writes that change nothing else it reads are kept; the new Inbox's own go where they say.
 */
export function KeepInboxGroup({ children }: { children: ReactNode }): ReactNode {
  const context = useContext(UNSAFE_NavigationContext);
  const { search } = useLocation();
  const own = useRef(false);
  const priority = new URLSearchParams(search).get("group") === "priority";
  const value = useMemo(() => {
    if (!priority) return context;
    const { navigator } = context;
    const kept = (to: To, push: boolean) => (own.current ? to : keepPriority(to, search, push));
    const replace: typeof navigator.replace = (to, state, options) =>
      navigator.replace(kept(to, false), state, options);
    const push: typeof navigator.push = (to, state, options) =>
      navigator.push(kept(to, true), state, options);
    return { ...context, navigator: { ...navigator, push, replace } };
  }, [context, priority, search]);
  const ownWrite = useMemo<OwnWrite>(
    () => (write) => {
      own.current = true;
      try {
        write();
      } finally {
        own.current = false;
      }
    },
    []
  );
  return (
    <OwnWriteContext.Provider value={ownWrite}>
      <UNSAFE_NavigationContext.Provider value={value}>
        {children}
      </UNSAFE_NavigationContext.Provider>
    </OwnWriteContext.Provider>
  );
}
