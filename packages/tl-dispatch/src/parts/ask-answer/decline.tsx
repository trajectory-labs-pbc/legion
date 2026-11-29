import { Button } from "@legion/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@legion/ui/components/dialog";
import { Text } from "@legion/ui/components/text";
import { type ReactNode, useId, useState } from "react";

import { type CommandState, defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type Ask, DECLINE_NOTE_HINT, DECLINE_NOTE_MAX, useAskDecline } from "@/data/inbox/decline";
import { useReferenceDraft } from "@/data/reference-draft";
import { ReferenceTextarea } from "@/parts/conversation";

const useDeclineActions = defineActions(
  appCatalog,
  "ask-decline",
  ({ ready, send }: { ready: boolean; send: () => void }): { send: CommandState } => ({
    send: { enabled: ready, run: send },
  })
);

type Decline = ReturnType<typeof useAskDecline>;

/**
 * The dialog's body, mounted while it is open: the note in the composer's field, so `@`, `#` or
 * `[[` picks a reference as every other box does, what is left of its bound, any refusal, Cancel,
 * and the decline, which Ctrl/Cmd+Enter runs too. A pick written past the bound holds the decline,
 * so the bound is met here and not as the server's refusal.
 */
function DeclineNote({
  ask,
  decline,
  onCancel,
}: {
  ask: Ask;
  decline: Decline;
  onCancel: () => void;
}): ReactNode {
  const countId = useId();
  const hintId = useId();
  const draft = useReferenceDraft({
    issueKey: ask.issue_key ?? undefined,
    project: ask.anchor_artifact?.project,
  });
  const note = draft.written();
  const left = DECLINE_NOTE_MAX - note.length;
  useRegisterCommands(
    appCatalog,
    "ask-decline",
    useDeclineActions({
      ready: !decline.declining && left >= 0,
      send: () => decline.decline(note),
    })
  );
  return (
    <>
      <ReferenceTextarea
        describedBy={`${countId} ${hintId}`}
        disabled={decline.declining}
        draft={draft}
        label="Note (optional)"
        maxLength={DECLINE_NOTE_MAX}
      />
      <Text className="-mt-2" id={countId} render={<p />} size="caption" tone="muted">
        {left} {left === 1 ? "character" : "characters"} left
      </Text>
      <span className="sr-only" id={hintId}>
        {DECLINE_NOTE_HINT}
      </span>
      {decline.failure === undefined ? null : (
        <Text render={<p />} role="alert" tone="danger">
          {decline.failure}
        </Text>
      )}
      <DialogFooter>
        <Button disabled={decline.declining} onClick={onCancel} variant="ghost">
          Cancel
        </Button>
        <CommandButton
          commandId="ask-decline.send"
          loading={decline.declining}
          showIfDisabled
          showKey
          variant="default"
        />
      </DialogFooter>
    </>
  );
}

/**
 * "Decline to answer" under an open question, a ghost button at the default size, and its dialog.
 * The dialog stays while the decline is out, and shows a refusal over the note it keeps.
 */
export function AskDecline({
  ask,
  onDeclined,
}: {
  ask: Ask;
  onDeclined?: (id: string) => void;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const decline = useAskDecline(ask, (id) => {
    setOpen(false);
    onDeclined?.(id);
  });
  const close = (next: boolean) => {
    if (next || decline.declining) return;
    decline.reset();
    setOpen(false);
  };
  return (
    <>
      <Button
        className="self-start"
        disabled={decline.declining}
        onClick={() => setOpen(true)}
        variant="ghost"
      >
        {decline.declining ? "Declining…" : "Decline to answer"}
      </Button>
      <Dialog onOpenChange={close} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline to answer</DialogTitle>
            <DialogDescription>
              The question closes with no answer. Dispatch tells the agent that asked to decide
              without one.
            </DialogDescription>
          </DialogHeader>
          <DeclineNote ask={ask} decline={decline} onCancel={() => close(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
