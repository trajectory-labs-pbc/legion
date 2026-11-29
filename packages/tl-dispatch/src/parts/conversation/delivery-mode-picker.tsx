import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { InputGroupButton } from "@legion/ui/components/input-group";
import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

/** One mode the picker offers: its value and the word a person reads it by. */
export interface DeliveryModeOption<Mode extends string> {
  readonly value: Mode;
  readonly label: string;
}

/**
 * How a message reaches the session: a menu in the composer's foot row, its trigger naming the
 * mode a send goes in, listing only the modes the session takes (Send, Aside, BTW).
 */
export function DeliveryModePicker<Mode extends string>({
  modes,
  mode,
  onPick,
}: {
  modes: readonly DeliveryModeOption<Mode>[];
  mode: Mode;
  onPick: (mode: Mode) => void;
}): ReactNode {
  const current = modes.find((option) => option.value === mode)?.label ?? mode;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<InputGroupButton aria-label={`Delivery mode: ${current}`} size="sm" />}
      >
        {current}
        <ChevronDownIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Deliver as</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(value) => {
              const picked = modes.find((option) => option.value === value);
              if (picked !== undefined) onPick(picked.value);
            }}
            value={mode}
          >
            {modes.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
