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
import { Textarea } from "@legion/ui/components/textarea";
import { type ReactNode, useId, useState } from "react";

import { type Ask, DECLINE_NOTE_MAX, useAskDecline } from "@/data/inbox/decline";

/**
 * "Decline to answer" under an open question, a ghost button at the default size, and its dialog:
 * an optional note with what is left of its bound, Cancel, and the decline. The dialog stays while
 * the decline is out, and shows a refusal over the note it keeps. A note past the bound holds the
 * decline, so the bound is met here and not as the server's refusal.
 */
export function AskDecline({
  ask,
  onDeclined,
}: {
  ask: Ask;
  onDeclined?: (id: string) => void;
}): ReactNode {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const countId = useId();
  const decline = useAskDecline(ask, (id) => {
    setOpen(false);
    onDeclined?.(id);
  });
  const left = DECLINE_NOTE_MAX - note.length;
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
          <Textarea
            aria-describedby={countId}
            aria-label="Note (optional)"
            disabled={decline.declining}
            maxLength={DECLINE_NOTE_MAX}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Note (optional)"
            value={note}
          />
          <Text id={countId} render={<p />} size="caption" tone="muted">
            {left} {left === 1 ? "character" : "characters"} left
          </Text>
          {decline.failure === undefined ? null : (
            <Text render={<p />} role="alert" tone="danger">
              {decline.failure}
            </Text>
          )}
          <DialogFooter>
            <Button disabled={decline.declining} onClick={() => close(false)} variant="ghost">
              Cancel
            </Button>
            <Button
              disabled={decline.declining || left < 0}
              loading={decline.declining}
              onClick={() => decline.decline(note)}
            >
              Decline to answer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
