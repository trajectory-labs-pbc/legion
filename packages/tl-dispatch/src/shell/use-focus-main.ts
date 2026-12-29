import { type RefObject, useEffect, useRef } from "react";

import type { PageLayout } from "./page-layout";

export function pageIdentityOf(layout: PageLayout, pathname: string): string {
  return layout.issue ?? layout.project ?? pathname;
}

export function useFocusMainOnPageChange(
  main: RefObject<HTMLElement | null>,
  identity: string
): void {
  const shown = useRef(identity);
  useEffect(() => {
    if (shown.current === identity) return;
    shown.current = identity;
    main.current?.focus();
  }, [identity, main]);
}
