import type { ReactNode } from "react";

import { type FlagId, useFlag } from "@/stores/flags";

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
