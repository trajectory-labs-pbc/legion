import { useCallback, useState } from "react";

import type { Folds } from "@/parts/list";

export function useFolds(): Folds {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback(
    (key: string) =>
      setFolded((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    []
  );
  return [folded, toggle];
}
