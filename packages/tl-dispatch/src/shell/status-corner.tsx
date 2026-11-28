import { Button } from "@legion/ui/components/button";
import { panelMotion, toastClass } from "@legion/ui/lib/overlay-styles";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { CircleAlertIcon } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { useLiveSocketPill } from "@/data/live";
import { useFootInset } from "@/upstream/shell";
import { DraftsNotKept, PendingWritesIndicator } from "@/upstream/widgets/status";
import type { SignOut } from "./use-sign-out";

/** One line of the corner, on the toast's surface (SU5). */
function CornerLine({
  children,
  action,
  danger = false,
  ...props
}: {
  children: ReactNode;
  action?: ReactNode;
  danger?: boolean;
  "data-testid"?: string;
  role?: "alert";
}): ReactNode {
  return (
    <div className={cn(toastClass, panelMotion)} {...props}>
      {danger ? <CircleAlertIcon aria-hidden className="size-4 shrink-0 text-danger" /> : null}
      <span className={cn(textVariants(), "min-w-0 flex-1 truncate")}>{children}</span>
      {action}
    </div>
  );
}

/**
 * The corner that reports writes on their way, a sign-out under way or refused, and a live feed
 * that stopped: the one float of the foot's status layer, above the banner layer and never under
 * its floor (`frame.css` places it). A sign-out runs from the account menu or the palette, so it
 * shows here, whether the sidebar is drawn, folded or a closed drawer.
 */
export function StatusCorner({
  signOut,
}: {
  signOut?: Pick<SignOut, "start" | "pending" | "error" | "clearError">;
}) {
  const corner = useRef<HTMLDivElement>(null);
  useFootInset(corner, true, "status");
  const connection = useLiveSocketPill();
  return (
    <div
      className="pointer-events-none fixed right-4 z-50 flex flex-col items-end gap-2 *:pointer-events-auto"
      data-status-corner=""
      ref={corner}
    >
      <PendingWritesIndicator />
      <DraftsNotKept />
      {signOut?.error === undefined ? null : (
        <CornerLine
          action={
            <span className="flex shrink-0 items-center gap-1">
              <Button loading={signOut.pending} onClick={signOut.start} size="xs" variant="ghost">
                Retry
              </Button>
              <Button
                disabled={signOut.pending}
                onClick={signOut.clearError}
                size="xs"
                variant="ghost"
              >
                Dismiss
              </Button>
            </span>
          }
          danger
          role="alert"
        >
          {signOut.error}
        </CornerLine>
      )}
      {/* Never hidden, so a screen reader announces a line when it appears; empty, it takes no room. */}
      <div
        className="flex flex-col items-end gap-2 empty:-mt-2"
        data-testid="connection-status"
        role="status"
      >
        {signOut?.pending === true && signOut.error === undefined ? (
          <CornerLine data-testid="signing-out">Signing out…</CornerLine>
        ) : null}
        {connection === "stuck" ? (
          <CornerLine
            action={
              <Button onClick={() => window.location.reload()} size="xs" variant="ghost">
                Reload
              </Button>
            }
            danger
            data-testid="connection-pill"
          >
            Live updates are not reaching this page
          </CornerLine>
        ) : connection === "reconnecting" ? (
          <CornerLine data-testid="connection-pill">Reconnecting…</CornerLine>
        ) : null}
      </div>
    </div>
  );
}
