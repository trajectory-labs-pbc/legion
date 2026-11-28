import { Textarea } from "@legion/ui/components/textarea";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";

/**
 * The message box at the foot of a conversation. It grows with its text up to a limit, and its
 * one primary Send runs the conversation's send command, which Enter runs too; Shift+Enter is a
 * new line.
 */
export function MessageBox({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}): ReactNode {
  return (
    // On the turns' measure: the box's edges line up with the text above it (IV2).
    <div className="px-gutter pb-6">
      <div className="mx-auto flex w-full max-w-180 items-end gap-2">
        <Textarea
          aria-label={label}
          className="max-h-48 flex-1 resize-none overflow-y-auto"
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={1}
          value={value}
        />
        {/* Greyed while the box is empty, as a chat's Send is, rather than gone. */}
        <CommandButton commandId="conversation.send" showIfDisabled variant="default" />
      </div>
    </div>
  );
}
