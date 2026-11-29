import { Pane } from "@legion/ui/blocks/pane";
import { KbdSequence } from "@legion/ui/components/kbd";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import type { CommandId } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useCommandShortcut } from "@/commands/use-command";

/** Where a peek sits (IV3): from 1280 px a 480 px column beside the list, as the Inbox's pane is,
 *  so the list's rows end, with their marks and their ends, where it starts; below, 480 px over
 *  the list at its right, and the whole list below 768 px. */
export const PEEK_PLACE =
  "absolute inset-y-0 right-0 z-20 w-120 max-w-full max-md:w-full xl:static xl:shrink-0";

/** A command's first key beside its button, so the foot's action shows it at rest; a touch
 *  screen has no key to press, so it shows none there. */
export function KeyHint({ commandId }: { commandId: CommandId }): ReactNode {
  const steps = useCommandShortcut(commandId);
  return steps === null ? null : <KbdSequence className="pointer-coarse:hidden" steps={steps} />;
}

/**
 * The peek (IV3): the record's `Pane` over the list, under the view header. It fades in
 * (MO2). Its bar holds what the record is (its key, else its kind), the copy set of its kind
 * (`RecordCopies`, RF4) and Close; its foot holds one outline button, "Open <record>", with its
 * key inside it after the label, muted. A list on `useRecordList` takes the default commands; a list with its own names its own.
 */
export function Peek({
  title,
  context,
  copies,
  leading,
  properties,
  open,
  close = "record-list.close-peek",
  label = "Peek",
  testId,
  textAtFoot = false,
  children,
}: {
  title: ReactNode;
  /** The record's key, or its kind when it has no key a reader types. */
  context: ReactNode;
  /** The record's `RecordCopies`, before Close. */
  copies?: ReactNode;
  leading?: ReactNode;
  properties?: ReactNode;
  /** The foot's one action: the command that opens the record's page, and its words. */
  open: { label: string; commandId?: CommandId };
  /** The command that closes the peek. */
  close?: CommandId;
  /** What a reader hears the peek called. */
  label?: string;
  /** The browser tour's handle on the peek. */
  testId?: string;
  /** The body's text sits at its foot, as a chat's newest turn does. */
  textAtFoot?: boolean;
  children?: ReactNode;
}): ReactNode {
  const openCommand = open.commandId ?? "record-list.open-page";
  return (
    <Pane
      aria-label={label}
      className={cn(PEEK_PLACE, panelMotion)}
      close={<CommandButton commandId={close} size="icon-sm" />}
      context={context}
      data-testid={testId}
      end={copies}
      foot={
        <CommandButton
          commandId={openCommand}
          label={open.label}
          showKey
          size="sm"
          variant="outline"
        />
      }
      leading={leading}
      properties={properties}
      textAtFoot={textAtFoot}
      title={title}
    >
      {children}
    </Pane>
  );
}
