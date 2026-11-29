import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { InputGroupButton } from "@legion/ui/components/input-group";
import { Text } from "@legion/ui/components/text";
import { ChevronDownIcon, type LucideIcon } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";

/** What a picker's menu says while a switch is out, and why no value takes a pick. */
export const HELD_TEXT =
  "Waiting for the session to answer the last switch. Pick again once it does.";

/** One value a picker offers, and the word a person reads it by. */
export interface PickerOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

/** A run of a picker's values under one heading: a provider's models, say. */
export interface PickerOptionGroup<Value extends string> {
  readonly label: string | undefined;
  readonly options: readonly PickerOption<Value>[];
}

/**
 * A menu in the composer's foot row or in the line under the box, in shadcn's Model Selector
 * shape: its trigger names the value in force, and the menu lists the values offered, grouped
 * under their headings. A pick of a value
 * other than the one in force hands it to `onPick`. While `held` (a switch is out), the menu still
 * opens and its keys still move, but no value takes a pick, and its first line says why. The
 * arrows move through the values, Enter picks one, and Escape or leaving closes the menu with no
 * change.
 */
export function PickerMenu<Value extends string>({
  name,
  icon: Icon,
  quiet = false,
  value,
  empty,
  groups,
  held = false,
  onPick,
}: {
  /** What the picker sets, as its trigger's name begins: "Model". */
  name: string;
  /** A glyph the trigger leads with, before the value. */
  icon?: LucideIcon;
  /** A small muted trigger with no chevron, for a caption line: the value alone, as a chat names
   *  its model under the box. */
  quiet?: boolean;
  value: Value | undefined;
  /** What the trigger says while no value is in force: "model default". */
  empty?: string;
  groups: readonly PickerOptionGroup<Value>[];
  held?: boolean;
  onPick: (value: Value) => void;
}): ReactNode {
  const heldId = useId();
  const options = groups.flatMap((group) => group.options);
  const current = options.find((option) => option.value === value)?.label ?? value ?? empty ?? "";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            aria-label={`${name}: ${current}`}
            className={quiet ? "max-w-56 text-muted-foreground" : "max-w-56"}
            data-hit-area
            size={quiet ? "xs" : "sm"}
          />
        }
      >
        {Icon === undefined ? null : <Icon aria-hidden data-icon="inline-start" />}
        {/* On the value, not the trigger: a tooltip on the menu's own trigger re-renders the menu. */}
        <LabelTooltip label={name}>
          <span className="truncate">{current}</span>
        </LabelTooltip>
        {quiet ? null : <ChevronDownIcon aria-hidden />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" aria-describedby={held ? heldId : undefined}>
        {held ? (
          <Text
            className="max-w-64 px-2 py-1.5"
            id={heldId}
            render={<p />}
            size="caption"
            tone="muted"
          >
            {HELD_TEXT}
          </Text>
        ) : null}
        <DropdownMenuRadioGroup
          onValueChange={(picked) => {
            const option = options.find((candidate) => candidate.value === picked);
            if (option !== undefined && option.value !== value) onPick(option.value);
          }}
          value={value ?? ""}
        >
          {groups.map((group, index) => (
            <Fragment key={group.label ?? `group-${index}`}>
              {index > 0 ? <DropdownMenuSeparator /> : null}
              <DropdownMenuGroup>
                {group.label === undefined ? null : (
                  <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                )}
                {group.options.map((option) => (
                  <DropdownMenuRadioItem disabled={held} key={option.value} value={option.value}>
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuGroup>
            </Fragment>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
