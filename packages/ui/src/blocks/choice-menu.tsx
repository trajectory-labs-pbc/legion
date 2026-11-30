import { ChevronDownIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button, type ButtonProps } from "#registry/legion/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#registry/legion/ui/dropdown-menu";

/** One choice of a `ChoiceMenu`. */
interface Choice {
  id: string;
  label: string;
}

/**
 * A button that opens a menu of choices and hands the picked one's id to its caller, such as a
 * selection bar's "Snooze…": the button reads the same after a pick, since the choice is an
 * action, not a value it holds.
 */
function ChoiceMenu({
  label,
  name,
  choices,
  onPick,
  size = "sm",
  variant = "ghost",
}: {
  /** The button's words. */
  label: string;
  /** The button's accessible name, where its words alone do not say what it acts on. */
  name?: string;
  choices: readonly Choice[];
  onPick: (id: string) => void;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
}): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button aria-label={name} size={size} variant={variant} />}>
        {label}
        <ChevronDownIcon aria-hidden data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {choices.map((choice) => (
          <DropdownMenuItem key={choice.id} onClick={() => onPick(choice.id)}>
            {choice.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { type Choice, ChoiceMenu };
