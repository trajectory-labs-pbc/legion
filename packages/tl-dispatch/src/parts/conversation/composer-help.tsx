import { Button } from "@legion/ui/components/button";
import { Kbd } from "@legion/ui/components/kbd";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@legion/ui/components/popover";
import { Text } from "@legion/ui/components/text";
import { CircleHelp } from "lucide-react";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";

/** The question mark's name, said on hover, on focus and to a screen reader. */
export const HELP_LABEL = "What the message box does";

/** A prefix a person types at the start of a message, as the panel shows it. */
function Prefix({ children }: { children: string }): ReactNode {
  return <Kbd>{children}</Kbd>;
}

/**
 * The question mark in the composer's foot row and the panel it opens: what `!` does, where a
 * `/` command runs, and what the view keeps of the conversation. The words are upstream's
 * (`MessageBoxHelp.tsx`). Escape or a press outside closes the panel and puts the focus back on
 * the question mark.
 */
export function ComposerHelp({
  hint,
  notice,
}: {
  /** How each reference door opens and who a pick tells, the box's own hint. */
  hint: string;
  /** Why the session offers less than both pickers, when it does. */
  notice?: string;
}): ReactNode {
  return (
    <Popover>
      <LabelTooltip label={HELP_LABEL}>
        <PopoverTrigger
          render={<Button aria-label={HELP_LABEL} data-hit-area size="icon-sm" variant="ghost" />}
        >
          <CircleHelp aria-hidden />
        </PopoverTrigger>
      </LabelTooltip>
      <PopoverContent align="end" className="flex w-80 flex-col gap-2" side="top">
        <PopoverHeader>
          <PopoverTitle>The message box</PopoverTitle>
        </PopoverHeader>
        <ul className="flex flex-col gap-1">
          <Text render={<li />} size="caption" tone="muted">
            {hint}
          </Text>
          {notice === undefined ? null : (
            <Text render={<li />} size="caption" tone="muted">
              {notice}
            </Text>
          )}
          <Text render={<li />} size="caption" tone="muted">
            <Prefix>!</Prefix> at the start of a message runs the rest as a shell command in this
            session, and its output lands in the conversation. The command runs in the session's own
            working directory, the one the row under the message box shows. A BTW runs nothing: the
            session answers it.
          </Text>
          <Text render={<li />} size="caption" tone="muted">
            <Prefix>/</Prefix> at the start of a message runs one of the session's own commands, at
            the session itself. A command runs nowhere else.
          </Text>
          <Text render={<li />} size="caption" tone="muted">
            Live from the session: its turns are relayed while this page is open and are not stored.
            Messages sent to it through Dispatch, and its Dispatch replies, are kept.
          </Text>
        </ul>
      </PopoverContent>
    </Popover>
  );
}
