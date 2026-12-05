import { useMemo } from "react";

import { usePageNavigate, usePageSearchAll } from "@/navigation/hooks";
import type { PageSearchInput } from "@/navigation/page-route";
import { addressSearch, chosenOf, readAddress, resolve, viewAddress } from "./address";
import type { List, ListAddress, ListKeys, ListSearchKey, Resolved } from "./definition";

export interface ListRoute<Keys extends ListKeys> {
  /** As the address writes it; the home view's for a bare address. */
  address: ListAddress<Keys["filter"]>;
  resolved: Resolved<Keys>;
  /** On a bare address, the home view's search, which the page moves to. */
  redirect: PageSearchInput<ListSearchKey | Keys["filter"]> | undefined;
  /** The values the address names for a filter. */
  chosen: (filter: Keys["filter"]) => readonly string[];
  write: (address: ListAddress<Keys["filter"]>) => void;
}

export function useListRoute<Row, Context, Keys extends ListKeys>(
  list: List<Row, Context, Keys>
): ListRoute<Keys> {
  const all = usePageSearchAll(list.route);
  const navigate = usePageNavigate();
  return useMemo(() => {
    const written = readAddress(list, all);
    const address = written ?? viewAddress(list, list.home);
    return {
      address,
      resolved: resolve(list, address),
      redirect: written === undefined ? addressSearch(address) : undefined,
      chosen: (filter) => chosenOf(address, filter),
      write: (next) => navigate(list.route, { search: addressSearch(next), replace: true }),
    };
  }, [list, all, navigate]);
}
