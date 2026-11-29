import { Button } from "@legion/ui/components/button";
import type { AuthenticatedUser } from "@upstream-dispatch/api/types";
import { CircleAlertIcon, XIcon } from "lucide-react";
import type { RefObject } from "react";
import { CommandButton } from "@/commands/command-button";
import { LabelTooltip } from "@/commands/hotkey-tooltip";
import { lazyRegion } from "@/loading/lazy-region";
import { AppNameText } from "./app-name";
import { Sidebar } from "./sidebar";

const RELOAD = "Could not load the account menu. Reload";

/** The sidebar's contents: the name row (the account's menu, search, new issue), then the destinations. */
export function NavigationPanel({
  closeButtonRef,
  compact,
  onClose,
  user,
}: {
  closeButtonRef: RefObject<HTMLButtonElement | null>;
  /** Drawn in a drawer, which a Close button ends. */
  compact: boolean;
  onClose: () => void;
  user: AuthenticatedUser;
}) {
  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-1">
        <div className="mr-auto flex min-w-0">
          <AccountMenu login={user.login} onNavigate={compact ? onClose : undefined} />
        </div>
        <CommandButton
          commandId="global.search"
          label="Search"
          size="icon-sm"
          tooltipSide="bottom"
        />
        <CommandButton
          commandId="global.create"
          label="New issue"
          size="icon-sm"
          tooltipSide="bottom"
        />
        {compact ? (
          <LabelTooltip label="Close navigation" side="bottom">
            <Button
              aria-label="Close navigation"
              onClick={onClose}
              ref={closeButtonRef}
              size="icon-sm"
              variant="ghost"
            >
              <XIcon aria-hidden />
            </Button>
          </LabelTooltip>
        ) : (
          <CommandButton
            commandId="global.toggle-sidebar"
            label="Hide sidebar"
            ref={closeButtonRef}
            size="icon-sm"
            tooltipSide="bottom"
          />
        )}
      </div>
      <Sidebar onNavigate={compact ? onClose : undefined} peek={!compact} user={user} />
    </>
  );
}

// While the menu's code loads, the name stands in its place. If it fails to load, the name stays
// with one small Reload beside it, so the row keeps its height.
const AccountMenu = lazyRegion(
  "the account menu",
  () => import("./account-menu"),
  "AccountMenu",
  <AppNameText />,
  <>
    <AppNameText />
    <LabelTooltip label={RELOAD} side="bottom">
      <Button
        aria-label={RELOAD}
        onClick={() => window.location.reload()}
        size="icon-sm"
        variant="quiet-danger"
      >
        <CircleAlertIcon aria-hidden />
      </Button>
    </LabelTooltip>
  </>
);
