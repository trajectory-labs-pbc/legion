import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { pageHref, type RoutePath } from "./page-route";
import type { PathParams } from "./path";

/** What the move to this page carried beside its address, the history entry's state: what the
 *  page that moved here handed over, for the page to read and check. Its own module, so only the
 *  pages that read it carry it. */
export function usePageState(): unknown {
  const state: unknown = useLocation().state;
  return state;
}

/** Moves to a page with what it hands over beside the address, which the page reads with
 *  `usePageState`. */
export function useNavigateWithState(): <Path extends string>(
  page: RoutePath<Path, string>,
  params: PathParams<Path>,
  state: unknown
) => void {
  const navigate = useNavigate();
  return useCallback(
    (page, params, state) => void navigate(pageHref(page, params), { state }),
    [navigate]
  );
}
