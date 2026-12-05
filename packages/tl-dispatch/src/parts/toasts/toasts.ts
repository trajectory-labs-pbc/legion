import { createToastManager, type ToastData } from "@legion/ui/components/toast";
import type { ReactNode } from "react";

import { appCatalog } from "@/commands/app-catalog";
import { ariaKeyShortcuts, chipsOf } from "@/commands/key-chips";

export const TOAST_LIMIT = 3;
export const TOAST_MS = 5000;
export const ACTION_TOAST_MS = 8000;

export interface ToastAction {
  readonly label: string;
  readonly run: () => void;
}

export interface ToastRequest {
  readonly title: string;
  readonly tooltip?: string;
  readonly failure?: boolean;
  readonly icon?: ReactNode;
  readonly action?: ToastAction;
}

export type AppToastData = ToastData & { action?: ToastAction };

export const toastManager = createToastManager<AppToastData>();

const ACTION_SHORTCUT = ((): ToastData["shortcut"] => {
  const keys = appCatalog.command("toasts.press-action").keys ?? [];
  const first = keys[0];
  const aria = ariaKeyShortcuts(keys);
  return first === undefined || aria === undefined
    ? undefined
    : { caps: chipsOf(first), keys: aria };
})();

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
