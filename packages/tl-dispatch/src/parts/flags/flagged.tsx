import type { ReactNode } from "react";

import { type FlagId, useFlag } from "@/stores/flags";

/**
 * The fork's view while this browser's flag is on, else `fallback`, upstream's view: how a page
 * swaps in a part that is still being rebuilt. The flag's entry in `FLAGS` is all it declares.
 */
export function Flagged({
  flag,
  fallback,
  children,
}: {
  flag: FlagId;
  fallback: ReactNode;
  children: ReactNode;
}): ReactNode {
  return useFlag(flag) ? children : fallback;
}
