import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@legion/ui/components/input-group";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";

/**
 * The message box at the foot of a conversation, in the shape of shadcn's Prompt Input: one field
 * that grows with its text up to a limit, and under it a foot row with the session's pickers
 * (`tools`) at the left and the one primary Send at the right. Send runs the conversation's send
 * command, which Enter runs too; Shift+Enter is a new line. `notice` is a line above the box
 * about what a send there does, such as a session that takes no message; `below` holds the lines
 * under it, such as where a switch of the session's model stands.
 */
export function Composer({
  value,
  onChange,
  label,
  placeholder,
  tools,
  notice,
  below,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  /** The foot row's controls before Send: the delivery mode, the model and thinking level. */
  tools?: ReactNode;
  notice?: ReactNode;
  below?: ReactNode;
}): ReactNode {
  return (
    // On the turns' measure: the box's edges line up with the text above it (IV2).
    <div className="px-gutter pb-6" data-slot="composer">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-2">
        {notice}
        <InputGroup>
          <InputGroupTextarea
            aria-label={label}
            className="max-h-48 overflow-y-auto px-3 pt-3"
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            rows={1}
            value={value}
          />
          {/* The pickers wrap onto a second line at a phone width, Send staying at the right. */}
          <InputGroupAddon align="block-end" className="flex-wrap">
            {tools}
            {/* Greyed while the box is empty, as a chat's Send is, rather than gone. */}
            <CommandButton
              className="ml-auto"
              commandId="conversation.send"
              showIfDisabled
              size="sm"
              variant="default"
            />
          </InputGroupAddon>
        </InputGroup>
        {below}
      </div>
    </div>
  );
}
