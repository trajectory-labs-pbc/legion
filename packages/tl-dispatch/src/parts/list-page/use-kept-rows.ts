import { useState } from "react";

import type { Read } from "@/data/read";
import { type HeldRead, useHeldRead } from "@/parts/list";

// `drawn` is undefined for what is not kept, a failure or an empty list, so a later load shows
// its skeleton.
function useLastDrawn<T>(loading: boolean, drawn: T | undefined): T | undefined {
  const [last, setLast] = useState<T | undefined>(undefined);
  const next = loading ? last : drawn;
  if (next !== last) setLast(next);
  return next;
}

/** While a read the new address needs is out, the list keeps the rows it drew: it shows no
 *  failure and no empty state for an answer it does not have yet. */
export function useKeptRows<Drawn extends { rows: readonly unknown[] }>(
  read: Read<unknown>,
  live: Drawn | undefined
): { shown: Drawn | undefined; read: HeldRead<unknown> } {
  const loading = read.state === "loading";
  const kept = useLastDrawn(loading, live !== undefined && live.rows.length > 0 ? live : undefined);
  return {
    shown: loading ? kept : live,
    read: useHeldRead<unknown>(
      loading && kept !== undefined ? { state: "ready", data: kept, refreshError: undefined } : read
    ),
  };
}
