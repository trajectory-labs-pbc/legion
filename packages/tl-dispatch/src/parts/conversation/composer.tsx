import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@legion/ui/components/input-group";
import {
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useLayoutEffect,
  useRef,
} from "react";

import { CommandButton } from "@/commands/command-button";

/** A list a trigger typed in the box opened above it: the list itself, its id, and its
 *  highlighted row's id, which the box names as its active descendant. */
export interface ComposerList {
  readonly id: string;
  readonly activeId: string | undefined;
  readonly element: ReactNode;
}

/**
 * The message box at the foot of a conversation, in the shape of shadcn's Prompt Input: one field
 * that grows with its text up to a limit, and under it, inside the box, a foot row with its
 * controls (`tools`) and the one primary Send at the right. Send runs the conversation's send
 * command, which Enter runs too; Shift+Enter is a new line. `notice` holds the lines above the box
 * about what a send there does, such as a session that takes no message or where a switch of its
 * model stands; `below` is the one caption line under it, such as where the session runs.
 *
 * A trigger typed in the box (`/`, `@`, `#`, `[[`) opens `list` above it. The box keeps the focus and is the
 * list's combobox: `onKeyDown` sees each key first, and a key it handles (`preventDefault`) never
 * reaches Send. `onCaret` follows the caret, and `caret` moves it after an edit the box did not
 * type, such as a pick: a new `key` places it at `at`.
 */
export function Composer({
  value,
  onChange,
  label,
  placeholder,
  tools,
  notice,
  below,
  list,
  onKeyDown,
  onCaret,
  caret,
  describedBy,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  /** The foot row's controls before Send, such as the delivery mode and the help. The last of
   *  them takes the row's free space (`ml-auto`), so Send stays at its right end. */
  tools?: ReactNode;
  notice?: ReactNode;
  below?: ReactNode;
  list?: ComposerList;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onCaret?: (caret: number) => void;
  caret?: { readonly at: number; readonly key: number };
  /** The id of a line in `below` that describes the box, such as a hint. */
  describedBy?: string;
}): ReactNode {
  const field = useRef<HTMLTextAreaElement>(null);
  const key = caret?.key;
  const at = caret?.at;
  useLayoutEffect(() => {
    if (key === undefined || at === undefined) return;
    field.current?.setSelectionRange(at, at);
    onCaret?.(at);
    // Only a new key moves the caret; `onCaret` is the caller's and changes with each render.
  }, [key]);
  const follow = (event: SyntheticEvent<HTMLTextAreaElement>) =>
    onCaret?.(event.currentTarget.selectionStart);
  return (
    // On the turns' measure: the box's edges line up with the text above it (IV2).
    <div className="px-gutter pt-2 pb-6" data-slot="composer">
      <div className="mx-auto flex w-full max-w-180 flex-col gap-2">
        {notice}
        <div className="relative">
          {list?.element}
          {/* One box on the muted fill, so it reads on the card in both themes, at the large
              corner, its 1 px edge the border's colour until the field takes the focus, and then
              the focus colour, not an outline around the whole row. */}
          <InputGroup className="rounded-xl border-border bg-muted" edgeFocus>
            <InputGroupTextarea
              aria-activedescendant={list?.activeId}
              aria-autocomplete={onCaret === undefined ? undefined : "list"}
              aria-controls={list?.id}
              aria-describedby={describedBy}
              aria-expanded={onCaret === undefined ? undefined : list !== undefined}
              aria-label={label}
              className="max-h-48 overflow-y-auto px-3 pt-3"
              onChange={(event) => {
                onChange(event.target.value);
                follow(event);
              }}
              onClick={follow}
              onKeyDown={onKeyDown}
              onKeyUp={follow}
              placeholder={placeholder}
              ref={field}
              role={onCaret === undefined ? undefined : "combobox"}
              rows={1}
              value={value}
            />
            {/* The pickers wrap onto a second line at a phone width, Send staying at the right. */}
            {/* A quiet control's hover is the accent step: the secondary step it takes on the card
                barely differs from the box's muted fill. */}
            <InputGroupAddon
              align="block-end"
              className="flex-wrap max-xl:gap-4 [&_[data-variant=ghost]:hover]:bg-accent"
            >
              {tools}
              {/* The row's one filled control, a round arrow named "Send message". While the box is
                  empty it is greyed, as a chat's Send is, rather than gone: a disc on the avatar
                  fill, which keeps its shape on the box, with its arrow in the muted text colour at
                  full strength. Below 1280 px its 44 px target is a box around the disc
                  (`data-hit-area`), and the row's wider gap keeps that box off the help. */}
              <CommandButton
                className="size-7 rounded-full disabled:bg-avatar disabled:opacity-100"
                commandId="conversation.send"
                data-hit-area
                showIfDisabled
                size="icon-sm"
                variant="default"
              />
            </InputGroupAddon>
          </InputGroup>
        </div>
        {below}
      </div>
    </div>
  );
}
