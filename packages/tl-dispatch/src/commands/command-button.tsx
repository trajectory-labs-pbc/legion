import { Button, type ButtonProps } from "@legion/ui/components/button";
import type { CommandId } from "./app-catalog";
import { type CommandView, commandStore } from "./command-store";
import { HotkeyTooltip, type HotkeyTooltipProps } from "./hotkey-tooltip";
import { useCommand, useCommandShortcut } from "./use-command";

export interface CommandButtonProps extends Omit<ButtonProps, "onClick" | "children" | "render"> {
  commandId: CommandId;
  /** Replaces the catalog's label; the icon, the key and the run stay the command's. */
  label?: string;
  /** A disabled command hides its button unless this is set: a greyed primary looks broken. */
  showIfDisabled?: boolean;
  /** Where the tooltip opens; the top unless the button sits on an edge, as the sidebar's do. */
  tooltipSide?: HotkeyTooltipProps["side"];
  /** Shows the command's key after the label, muted, so the button shows its key at rest; a
   *  touch screen has no keys, so it shows none there. */
  showKey?: boolean;
}

/** A destructive command draws as one; an icon-only button is ghost; any other is outline. */
export function commandButtonVariant(view: CommandView, iconOnly: boolean): ButtonProps["variant"] {
  if (view.command.destructive === true) return "destructive";
  return iconOnly ? "ghost" : "outline";
}

/** A button for one command: its label, icon, key and gate come from the catalog, and a click runs what its key runs. */
export function CommandButton({
  commandId,
  label,
  size,
  variant,
  showIfDisabled = false,
  tooltipSide,
  showKey = false,
  ...rest
}: CommandButtonProps) {
  const view = useCommand(commandId);
  const steps = useCommandShortcut(commandId);
  if (view === undefined || (!view.enabled && !showIfDisabled)) return null;
  // An `icon*` size shows the icon alone, named by `aria-label`.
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
        {onlyIcon ? null : <span>{shown}</span>}
        {showKey && !onlyIcon && steps !== null ? (
          // The tooltip names the key to a screen reader; here it is for the eye.
          <span
            aria-hidden
            className="text-muted-foreground pointer-coarse:hidden"
            data-slot="button-key"
          >
            {steps.map((step) => step.join("")).join(" then ")}
          </span>
        ) : null}
      </Button>
    </HotkeyTooltip>
  );
}
