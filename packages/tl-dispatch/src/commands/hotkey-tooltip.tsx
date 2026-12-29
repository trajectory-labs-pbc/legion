import { Button, type ButtonProps } from "@legion/ui/ui/button";
import { cloneElement, type ReactElement, type Ref, useEffect, useSyncExternalStore } from "react";

import { loadNamed } from "@/loading/lazy-named";
import type { CommandId } from "./app-catalog";
import type { HotkeyTooltipPopup, TooltipSide } from "./hotkey-tooltip-popup";
import { useAriaKeyShortcuts, useCommand, useCommandShortcut } from "./use-command";
import { useKeptFocus } from "./use-kept-focus";

let popup: typeof HotkeyTooltipPopup | undefined;
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

/**
 * Offline the tooltip's code loads when the network returns; a failure online leaves every control
 * working with its keys and no tooltip, and the stale-chunk recovery reloads a page a deploy
 * outdated.
 */
export function loadHotkeyTooltip(
  load: () => Promise<{ HotkeyTooltipPopup: typeof HotkeyTooltipPopup }> = () =>
    import("./hotkey-tooltip-popup")
): Promise<void> {
  loading ??= loadNamed(load, "HotkeyTooltipPopup").then(
    (loaded) => {
      popup = loaded;
      for (const listener of listeners) listener();
    },
    (error: unknown) => {
      console.error("Dispatch: the key tooltips failed to load", error);
    }
  );
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function useTooltipPopup(): typeof HotkeyTooltipPopup | undefined {
  const Popup = useSyncExternalStore(subscribe, () => popup);
  useEffect(() => {
    void loadHotkeyTooltip();
  }, []);
  return Popup;
}

type Trigger = ReactElement<{ "aria-keyshortcuts"?: string; ref?: Ref<HTMLElement> }>;

export function LabelTooltip({
  children,
  label,
  side,
}: {
  children: Trigger;
  label: string | undefined;
  side?: TooltipSide;
}) {
  const Popup = useTooltipPopup();
  const ref = useKeptFocus(children.props.ref);
  const trigger = cloneElement(children, { ref });
  if (Popup === undefined || label === undefined) return trigger;
  return <Popup chips={null} label={label} side={side} trigger={trigger} />;
}

export function LabelIconButton({
  label,
  side,
  size = "icon-sm",
  variant = "ghost",
  ...props
}: Omit<ButtonProps, "aria-label" | "size"> & {
  label: string;
  side: TooltipSide;
  size?: "icon-sm" | "icon-xs";
}) {
  return (
    <LabelTooltip label={label} side={side}>
      <Button aria-label={label} size={size} variant={variant} {...props} />
    </LabelTooltip>
  );
}

export interface HotkeyTooltipProps {
  commandId: CommandId;
  children: Trigger;
  label?: string;
  side?: TooltipSide;
}

export function HotkeyTooltip({ commandId, children, label, side }: HotkeyTooltipProps) {
  const view = useCommand(commandId);
  const chips = useCommandShortcut(commandId);
  const Popup = useTooltipPopup();
  const ref = useKeptFocus(children.props.ref);
  const keys = useAriaKeyShortcuts(commandId);
  const trigger = cloneElement(children, { "aria-keyshortcuts": keys, ref });
  if (view === undefined || Popup === undefined) return trigger;
  return <Popup chips={chips} label={label ?? view.label} side={side} trigger={trigger} />;
}
