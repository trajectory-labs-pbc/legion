import type { RefObject } from "react";
import { CommandButton } from "@/commands/command-button";
import { LabelIconButton } from "@/commands/hotkey-tooltip";
import { CloseIcon, ErrorIcon } from "@/commands/icons";
import type { AuthenticatedUser } from "@/data/session";
import { lazyRegion } from "@/loading/lazy-region";
import { UNSAVED_HOLD_WORDS, usePersonReload } from "@/upstream/shell";
import { AppNameText } from "./app-name";
import { Sidebar } from "./sidebar";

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
      <div className="flex h-bar shrink-0 items-center gap-1">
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
          <LabelIconButton
            label="Close navigation"
            onClick={onClose}
            ref={closeButtonRef}
            side="bottom"
          >
            <CloseIcon aria-hidden />
          </LabelIconButton>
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

/** The name row's account when the menu's code cannot load: the name, and an icon to reload. */
export function AccountMenuFailed() {
  const reload = usePersonReload();
  return (
    <>
      <AppNameText />
      <LabelIconButton
        label={reload.held ? UNSAVED_HOLD_WORDS : "Could not load the account menu. Reload"}
        onClick={reload.press}
        side="bottom"
        variant="quiet-danger"
      >
        <ErrorIcon aria-hidden />
      </LabelIconButton>
    </>
  );
}

const AccountMenu = lazyRegion("the account menu", () => import("./account-menu"), "AccountMenu", {
  fallback: <AppNameText />,
  failed: <AccountMenuFailed />,
});
