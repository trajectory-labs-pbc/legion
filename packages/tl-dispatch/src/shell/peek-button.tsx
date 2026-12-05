import { CommandButton, type CommandButtonProps } from "@/commands/command-button";

export function PeekButton(
  props: Omit<CommandButtonProps, "aria-label" | "commandId" | "label" | "size">
) {
  return <CommandButton commandId="global.inbox-drawer" size="icon-sm" {...props} />;
}
