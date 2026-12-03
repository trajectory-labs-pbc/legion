import type { ReactElement, ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "#registry/legion/ui/dropdown-menu";

/** One setting of a view, such as its grouping, and the choices it offers. */
interface DisplaySetting {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

/**
 * A view's Display menu: one row for each setting, which names the setting and its choice, and
 * opens the choices in a second menu. A choice closes the menu. The open state is the caller's.
 */
function DisplayMenu({
  settings,
  open,
  onOpenChange,
  trigger,
  returnFocusTo,
}: {
  settings: readonly DisplaySetting[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opens the menu. */
  trigger: ReactElement;
  /** Where Escape puts the focus back; none gives it back to `trigger`. */
  returnFocusTo?: () => HTMLElement | null;
}): ReactNode {
  return (
    <DropdownMenu onOpenChange={onOpenChange} open={open}>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        align="end"
        className="w-64"
        finalFocus={returnFocusTo && (() => returnFocusTo() ?? true)}
      >
        {settings.map((setting) => (
          <DropdownMenuSub key={setting.id}>
            <DropdownMenuSubTrigger>
              <span className="shrink-0">{setting.label}</span>
              <span className="min-w-0 flex-1 truncate text-end text-muted-foreground">
                {setting.options.find((option) => option.value === setting.value)?.label}
              </span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                onValueChange={(value: string) => setting.onChange(value)}
                value={setting.value}
              >
                {setting.options.map((option) => (
                  <DropdownMenuRadioItem key={option.value} value={option.value}>
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { DisplayMenu, type DisplaySetting };
