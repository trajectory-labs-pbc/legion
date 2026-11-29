import { Button } from "@legion/ui/components/button";
import { popupMotion, toastClass } from "@legion/ui/lib/overlay-styles";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { CircleAlertIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useLiveSocketPill } from "@/data/live";
import { useNotices } from "@/stores/notices";
import { useFootInset } from "@/upstream/shell";
import { DraftsNotKept, PendingWritesIndicator } from "@/upstream/widgets/status";
import type { SignOut } from "./use-sign-out";

/** One line of the corner, on the toast's surface (SU5) and with its fade (MO2): it mounts in its
 *  starting style, as a Base UI popup does, so `popupMotion` fades it in; it leaves at once. */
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
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}): ReactNode {
  const [starting, setStarting] = useState(true);
  useEffect(() => {
    // Two frames, so the line paints once in its starting style before the fade begins.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setStarting(false));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div
      className={cn(toastClass, popupMotion)}
      data-starting-style={starting ? "" : undefined}
      {...props}
    >
      {danger ? <CircleAlertIcon aria-hidden className="size-4 shrink-0 text-danger" /> : null}
      <span className={cn(textVariants(), "min-w-0 flex-1 truncate")}>{children}</span>
      {action}
    </div>
  );
}

/** How long a toast with an action stays while the pointer is off it (TO2). */
export const TOAST_WITH_ACTION_MS = 8000;

/** A refused sign-out: Retry is its one action (TO1). It goes after 8 s, held while the pointer
 *  is on it or a retry is out (TO2); the session stays. */
function RefusedSignOut({
  signOut,
}: {
  signOut: Pick<SignOut, "start" | "pending" | "error" | "clearError">;
}): ReactNode {
  const [pointed, setPointed] = useState(false);
  const clear = useRef(signOut.clearError);
  clear.current = signOut.clearError;
  const held = pointed || signOut.pending;
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => clear.current(), TOAST_WITH_ACTION_MS);
    return () => clearTimeout(timer);
  }, [held]);
  return (
    <CornerLine
      action={
        <Button loading={signOut.pending} onClick={signOut.start} size="xs" variant="ghost">
          Retry
        </Button>
      }
      danger
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      role="alert"
    >
      {signOut.error}
    </CornerLine>
  );
}

/** How long a toast with no action stays while the pointer is off it (TO2). */
export const TOAST_MS = 5000;

/** The newest notice, such as a copy's confirmation (KB5): drawn in the status region, or as an
 *  alert when it says what failed (TO3). It goes after 5 s, or 8 s with an action, held while the
 *  pointer is on it (TO2). */
function NoticeLine({ failed }: { failed: boolean }): ReactNode {
  const current = useNotices((state) => state.current);
  const notice = current?.failed === failed ? current : undefined;
  const dismiss = useNotices((state) => state.dismiss);
  const [pointed, setPointed] = useState(false);
  useEffect(() => {
    if (notice === undefined || pointed) return;
    const timer = setTimeout(
      () => dismiss(notice.id),
      notice.action === undefined ? TOAST_MS : TOAST_WITH_ACTION_MS
    );
    return () => clearTimeout(timer);
  }, [notice, pointed, dismiss]);
  if (notice === undefined) return null;
  return (
    <CornerLine
      action={notice.action}
      danger={failed}
      data-testid="notice"
      key={notice.id}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      role={failed ? "alert" : undefined}
    >
      {notice.text}
    </CornerLine>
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
      {signOut?.error === undefined ? null : <RefusedSignOut signOut={signOut} />}
      <NoticeLine failed />
      {/* Never hidden, so a screen reader announces a line when it appears; empty, it takes no room. */}
      <div
        className="flex flex-col items-end gap-2 empty:-mt-2"
        data-testid="connection-status"
        role="status"
      >
        <NoticeLine failed={false} />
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
