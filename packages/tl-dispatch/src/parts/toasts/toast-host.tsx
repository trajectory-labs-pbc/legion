import { ToastProvider, ToastViewport, useToastManager } from "@legion/ui/components/toast";
import { type ReactNode, useEffect } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type AppToastData, pressToast, TOAST_LIMIT, toastManager } from "./toasts";

const useToastActions = defineActions(appCatalog, "toasts", (press: (() => void) | undefined) => ({
  // Off while no toast has an action, so `Shift+Z` stays a letter elsewhere.
  "press-action": { enabled: press !== undefined, run: () => press?.() },
}));

/** Reads the open toasts from Base UI's store, newest first: closes those past the limit, which
 *  Base UI only hides, and gives `Shift+Z` the newest action. */
function ToastKeys(): null {
  const { toasts, close } = useToastManager<AppToastData>();
  const open = toasts.filter((toast) => toast.transitionStatus !== "ending");
  const past = open.slice(TOAST_LIMIT).map((toast) => toast.id);
  useEffect(() => {
    for (const id of past) close(id);
  });
  const newest = open.find((toast) => toast.data?.action !== undefined);
  const action = newest?.data?.action;
  useRegisterCommands(
    appCatalog,
    "toasts",
    useToastActions(
      newest === undefined || action === undefined ? undefined : () => pressToast(newest.id, action)
    )
  );
  return null;
}

/** The app's toasts, for the status corner to place, and the key that presses the newest
 *  action. Mounted once, in the shell; its toasts, and their actions, go with it. */
export function ToastHost(): ReactNode {
  return (
    <ToastProvider limit={TOAST_LIMIT} toastManager={toastManager}>
      <ToastKeys />
      <ToastViewport />
    </ToastProvider>
  );
}
