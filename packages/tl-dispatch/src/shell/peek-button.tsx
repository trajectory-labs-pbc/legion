import { CommandButton, type CommandButtonProps } from "@/commands/command-button";
import { preloadInboxDrawer } from "./inbox-drawer";

/** Opens the inbox drawer over the page; its name, icon and key are the catalog's. The
 *  drawer's code starts to load as the pointer or the focus reaches it. */
export function PeekButton(
  props: Omit<CommandButtonProps, "aria-label" | "commandId" | "label" | "size">
) {
  return (
    <CommandButton
      commandId="global.inbox-drawer"
      onFocus={preloadInboxDrawer}
      onPointerEnter={preloadInboxDrawer}
      size="icon-sm"
      {...props}
    />
  );
}
