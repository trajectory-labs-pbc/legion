import { createToastManager, type ToastData } from "@legion/ui/components/toast";
import type { ReactNode } from "react";

import { appCatalog } from "@/commands/app-catalog";
import { ariaKeyShortcuts, chipsOf } from "@/commands/key-chips";

/** At most this many toasts show; a newer one closes the oldest (R14). */
export const TOAST_LIMIT = 3;
/** How long a toast stays, and one with an action, while the pointer and the focus are away. */
export const TOAST_MS = 5000;
export const ACTION_TOAST_MS = 8000;

/** A toast's one action, which its button and `Shift+Z` press. */
export interface ToastAction {
  readonly label: string;
  readonly run: () => void;
}

/** A toast as the app raises it: one line, its icon, and at most one action. */
export interface ToastRequest {
  readonly title: string;
  /** The rest of a failure's note, which its one line cuts (TO1). */
  readonly tooltip?: string;
  /** A failed write: drawn in the danger tone and announced at once. */
  readonly failure?: boolean;
  readonly icon?: ReactNode;
  readonly action?: ToastAction;
}

/** The UI package's fields, and the action that `Shift+Z` presses. */
export type AppToastData = ToastData & { action?: ToastAction };

/** The app's one toast store, which the status corner's host draws. */
export const toastManager = createToastManager<AppToastData>();

/** The caps and the `aria-keyshortcuts` of the key that presses a toast's action. */
const ACTION_SHORTCUT = ((): ToastData["shortcut"] => {
  const keys = appCatalog.command("toasts.press-action").keys ?? [];
  const first = keys[0];
  const aria = ariaKeyShortcuts(keys);
  return first === undefined || aria === undefined
    ? undefined
    : { caps: chipsOf(first), keys: aria };
})();

/** Closes toast `id` and runs its action. */
export function pressToast(id: string, action: ToastAction): void {
  toastManager.close(id);
  action.run();
}

/** `action`, run at most once: a closing toast still shows its button. */
function once(action: ToastAction): ToastAction {
  let ran = false;
  return {
    label: action.label,
    run: () => {
      if (ran) return;
      ran = true;
      action.run();
    },
  };
}

/** Raises a toast, and gives its id. */
export function raiseToast({
  title,
  tooltip,
  failure = false,
  icon,
  action,
}: ToastRequest): string {
  const press = action === undefined ? undefined : once(action);
  const id = toastManager.add({
    title,
    description: tooltip,
    type: failure ? "danger" : undefined,
    priority: failure ? "high" : "low",
    timeout: press === undefined ? TOAST_MS : ACTION_TOAST_MS,
    data: { icon, action: press, shortcut: press === undefined ? undefined : ACTION_SHORTCUT },
    actionProps:
      press === undefined
        ? undefined
        : { children: press.label, onClick: () => pressToast(id, press) },
  });
  return id;
}
