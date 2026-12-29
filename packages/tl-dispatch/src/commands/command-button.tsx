import { Button, type ButtonProps } from "@legion/ui/ui/button";
import { appCatalog, type CommandId } from "./app-catalog";
import { type CommandView, commandStore } from "./command-store";
import { HotkeyTooltip, type HotkeyTooltipProps } from "./hotkey-tooltip";
import { useAriaKeyShortcuts, useCommand } from "./use-command";

export interface CommandButtonProps extends Omit<ButtonProps, "onClick" | "children" | "render"> {
  commandId: CommandId;
  label?: string;
  /** A disabled command hides its button unless this is set: a greyed primary looks broken. */
  showIfDisabled?: boolean;
  tooltipSide?: HotkeyTooltipProps["side"];
  labelClassName?: string;
}

export function commandButtonVariant(view: CommandView, iconOnly: boolean): ButtonProps["variant"] {
  if (view.command.destructive === true) return "destructive";
  return iconOnly ? "ghost" : "outline";
}

export function CommandButton({
  commandId,
  label,
  size,
  variant,
  showIfDisabled = false,
  tooltipSide,
  labelClassName,
  ...rest
}: CommandButtonProps) {
  const view = useCommand(commandId);
  if (view === undefined || (!view.enabled && !showIfDisabled)) return null;
  const onlyIcon = size?.startsWith("icon") ?? false;
  const shown = label ?? view.label;
  const Icon = view.command.icon;
  return (
    <HotkeyTooltip commandId={commandId} label={shown} side={tooltipSide}>
      <Button
        {...rest}
        aria-label={rest["aria-label"] ?? (onlyIcon ? shown : undefined)}
        disabled={!view.enabled}
        onClick={() => commandStore.run(commandId)}
        size={size}
        variant={variant ?? commandButtonVariant(view, onlyIcon)}
      >
        {Icon === undefined ? null : (
          <Icon aria-hidden data-icon={onlyIcon ? undefined : "inline-start"} />
        )}
        {onlyIcon ? null : <span className={labelClassName}>{shown}</span>}
      </Button>
    </HotkeyTooltip>
  );
}

export interface CommandMenuTriggerProps extends Omit<ButtonProps, "children"> {
  commandId: CommandId;
  labelClassName?: string;
}

/**
 * The menu's trigger renders this through its render prop, which would clone a tooltip's wrapper
 * in its place, so it carries its keys as `aria-keyshortcuts` alone. It runs nothing itself; the
 * command opens the menu by its key.
 */
export function CommandMenuTrigger({
  commandId,
  labelClassName,
  ...props
}: CommandMenuTriggerProps) {
  const { label, icon: Icon } = appCatalog.command(commandId);
  const keys = useAriaKeyShortcuts(commandId);
  return (
    <Button size="sm" variant="ghost" {...props} aria-keyshortcuts={keys}>
      {Icon === undefined ? null : <Icon aria-hidden data-icon="inline-start" />}
      <span className={labelClassName}>{label}</span>
    </Button>
  );
}
