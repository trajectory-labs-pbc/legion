import { useEffect } from "react";

import type { ReportedWrite } from "@/data/issue/writes/field";
import { usePageToasts } from "@/parts/toasts";

/** A write of a field that failed says why in a toast, with its Retry where trying again can work. */
export function useFailureToast({ failure }: ReportedWrite): void {
  const raise = usePageToasts();
  const text = failure?.text;
  const retry = failure?.retry;
  useEffect(() => {
    if (text === undefined) return;
    raise({
      failure: true,
      title: text,
      ...(retry === undefined ? {} : { action: { label: "Retry", run: retry } }),
    });
    // One toast for each failure: `retry` is made anew on each render.
  }, [raise, text]);
}
