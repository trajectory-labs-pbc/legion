import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import type { ReactNode } from "react";

import { popupMotion } from "#registry/legion/lib/overlay-styles";
import { textVariants } from "#registry/legion/lib/typography";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { Button } from "#registry/legion/ui/button";
import { KbdSequence } from "#registry/legion/ui/kbd";

/** A toast's own fields beside Base UI's. The caller binds the shortcut's key; the toast only
 *  shows its caps and names it in `aria-keyshortcuts`. */
interface ToastData {
  icon?: ReactNode;
  /** The caps by step (`[["⇧", "Z"]]`) and the `aria-keyshortcuts` value (`"Shift+Z"`). */
  shortcut?: { caps: readonly (readonly string[])[]; keys: string };
}

type ToastObject = ToastPrimitive.Root.ToastObject<ToastData>;

/** One toast: an icon, its `title` on one line and at most one action, with no focus
 *  taken (TO1, TO3). It takes its content's width, from 256 px to 384 px, so a short toast
 *  leaves no gap before its action; the stack lines up on its right edge. The same 12 px space
 *  sits inside its left edge and inside its action's right edge, and a floating layer's
 *  elevation (SU9). Its `description` is its tooltip. `type: "danger"` is a failure, which the
 *  caller adds with `priority: "high"` so that it is announced at once. */
function Toast({ toast }: { toast: ToastObject }) {
  const { icon, shortcut } = toast.data ?? {};
  return (
    <ToastPrimitive.Root
      className={cn(
        "group/toast flex w-fit min-w-64 max-w-[min(100%,--spacing(96))] items-center gap-3 rounded-lg border border-border bg-popover py-2 pr-3 pl-3 has-[button]:pr-1 text-popover-foreground shadow-popover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-limited:hidden",
        popupMotion
      )}
      data-slot="toast"
      // Escape belongs to the page under the toast (TO2).
      onKeyDown={(event) => {
        if (event.key === "Escape") event.preventBaseUIHandler();
      }}
      swipeDirection={[]}
      title={typeof toast.description === "string" ? toast.description : undefined}
      toast={toast}
    >
      {isDrawn(icon) ? (
        <span
          aria-hidden
          className="flex shrink-0 text-muted-foreground group-data-[type=danger]/toast:text-danger [&>svg]:size-4"
        >
          {icon}
        </span>
      ) : null}
      <ToastPrimitive.Title
        className={cn(textVariants({ weight: "medium" }), "min-w-0 flex-1 truncate")}
      />
      <ToastPrimitive.Action
        aria-keyshortcuts={shortcut?.keys}
        render={(props) => (
          <Button {...props} className={cn(props.className, "shrink-0")} size="xs" variant="ghost">
            {props.children}
            {shortcut === undefined ? null : (
              <span aria-hidden>
                <KbdSequence steps={shortcut.caps} />
              </span>
            )}
          </Button>
        )}
      />
    </ToastPrimitive.Root>
  );
}

/** The store's toasts, oldest first, in one always-mounted polite region for the status corner to
 *  place. Base UI's provider holds the store: its timer pauses while the pointer or the focus is on
 *  the toasts, and a toast past its `limit` is hidden. */
function ToastViewport({ className }: { className?: string }) {
  const { toasts } = ToastPrimitive.useToastManager<ToastData>();
  return (
    <ToastPrimitive.Viewport
      className={cn("flex flex-col items-end gap-2", className)}
      data-slot="toast-viewport"
    >
      {[...toasts].reverse().map((toast) => (
        <Toast key={toast.id} toast={toast} />
      ))}
    </ToastPrimitive.Viewport>
  );
}

const { Provider: ToastProvider, createToastManager, useToastManager } = ToastPrimitive;

export { createToastManager, Toast, type ToastData, ToastProvider, ToastViewport, useToastManager };
