import { useCallback, useEffect, useRef } from "react";

import { raiseToast, type ToastRequest, toastManager } from "./toasts";

/** `raiseToast` for a page: the toasts it raised close when the page closes, and a write that ends
 *  after that raises none, so no Undo outlives the rows it would put back. */
export function usePageToasts(): (request: ToastRequest) => void {
  const raised = useRef(new Set<string>());
  const open = useRef(false);
  useEffect(() => {
    const ids = raised.current;
    open.current = true;
    return () => {
      open.current = false;
      for (const id of ids) toastManager.close(id);
      ids.clear();
    };
  }, []);
  return useCallback((request: ToastRequest) => {
    if (open.current) raised.current.add(raiseToast(request));
  }, []);
}
