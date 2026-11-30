import { Button } from "@legion/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@legion/ui/components/input-group";
import { Text } from "@legion/ui/components/text";
import { CornerDownRightIcon, XIcon } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";

import {
  BROADCAST_HINT,
  type BroadcastCreated,
  type Composer,
  MODE_CHOICES,
  type Recipient,
  type SendRow,
  sentText,
} from "@/data/broadcast-send";
import { useBroadcastLine, useBroadcastText } from "@/data/broadcasts";
import { useReferenceDraft } from "@/data/reference-draft";
import { PickerMenu, StopTrying, useReferenceField } from "@/parts/conversation";
import { ActorFace, AgentLink, AgentRef, BroadcastLink } from "@/parts/refs";
import { useNotices } from "@/stores/notices";

const useBroadcastActions = defineActions(appCatalog, "broadcast", (composer: Composer) => ({
  send: { enabled: composer.refusal === undefined, run: composer.send },
}));

/** A selected agent as RF1's 24 px chip at both widths: its face and name, the link to its live
 *  view, then the mark inside the chip that takes it out of the selection. Below 1280 px each
 *  keeps its size, and the finger's 44 px is a box drawn round it (`data-hit-area`). */
function RecipientChip({
  recipient,
  onRemove,
}: {
  recipient: Recipient;
  onRemove: () => void;
}): ReactNode {
  return (
    <li className="flex h-6 min-w-0 max-w-full items-center rounded-md hover:bg-secondary">
      <AgentLink
        className="relative flex h-6 min-w-0 items-center gap-1.5 rounded-md pl-1.5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        data-hit-area
        sessionId={recipient.sessionId}
      >
        <ActorFace kind="agent" name={recipient.name} />
        <span className="min-w-0 truncate">
          {recipient.note === undefined ? recipient.name : `${recipient.name} · ${recipient.note}`}
        </span>
      </AgentLink>
      <Button
        aria-label={`Remove ${recipient.name} from this broadcast`}
        className="relative text-muted-foreground"
        data-hit-area
        onClick={onRemove}
        size="icon-xs"
        variant="ghost"
      >
        <XIcon aria-hidden />
      </Button>
    </li>
  );
}

/**
 * The broadcast a selection is waiting to become, at the foot of the Agents list: who it goes to,
 * each selected session a chip that links its live view, says why the send leaves it out or
 * cannot vouch for it, and takes it out of the selection; the message, with the composer's
 * reference picker; how it is delivered; and Send, which names how many it reaches, or why it
 * refuses. How many are selected is the selection bar's to say (LR5).
 */
export function BroadcastComposer({
  composer,
  onDeselect,
}: {
  composer: Composer;
  onDeselect: (sessionId: string) => void;
}): ReactNode {
  useRegisterCommands(appCatalog, "broadcast", useBroadcastActions(composer));
  const draft = useReferenceDraft({ value: composer.draft, onChange: composer.setDraft });
  const { list, field } = useReferenceField(draft);
  const lineId = useId();
  const refusalId = useId();
  const hintId = useId();
  // The refusal is said once: on the notice line when it is that line, else on its own.
  const refusalLine =
    composer.refusal !== undefined && composer.refusal !== composer.notice?.text
      ? composer.refusal
      : undefined;
  return (
    <section aria-label="Broadcast" className="flex flex-col gap-2 px-gutter py-3">
      {/* Pulled out by a chip's padding, so each line's first face sits on the text's edge. */}
      <ul aria-label="Selected agents" className="-mx-1.5 flex flex-wrap gap-1">
        {composer.recipients.map((recipient) => (
          <RecipientChip
            key={recipient.sessionId}
            onRemove={() => onDeselect(recipient.sessionId)}
            recipient={recipient}
          />
        ))}
      </ul>
      <div className="relative">
        {list}
        <InputGroup className="rounded-xl border-border bg-muted" edgeFocus>
          <InputGroupTextarea
            {...field}
            aria-describedby={composer.notice === undefined ? hintId : `${hintId} ${lineId}`}
            aria-label="Broadcast message"
            className="max-h-48 overflow-y-auto px-3 pt-3"
            placeholder="One message, sent to each selected agent"
            rows={2}
          />
          {/* What a pick writes, said to a screen reader: on screen it would cost the line the
              recipients and the message are owed, as upstream's narrow composer decides. */}
          <span className="sr-only" id={hintId}>
            {BROADCAST_HINT}
          </span>
          <InputGroupAddon align="block-end">
            <PickerMenu
              groups={[
                {
                  label: "Deliver as",
                  options: MODE_CHOICES.map(({ mode, label }) => ({ value: mode, label })),
                },
              ]}
              icon={CornerDownRightIcon}
              name="Delivery mode"
              onPick={composer.setDelivery}
              value={composer.delivery}
            />
            {/* The composer's round Send (SU6), named by what it sends: "Send to N", or why
                nobody is reached. Greyed while it refuses, the line under the box saying why. */}
            <CommandButton
              aria-describedby={
                composer.refusal === undefined
                  ? undefined
                  : refusalLine === undefined
                    ? lineId
                    : refusalId
              }
              className="ml-auto size-7 rounded-full data-disabled:bg-avatar data-disabled:opacity-100"
              commandId="broadcast.send"
              data-hit-area
              focusableWhenDisabled
              label={composer.sendLabel}
              showIfDisabled
              size="icon-sm"
              variant="default"
            />
          </InputGroupAddon>
        </InputGroup>
      </div>
      {composer.notice === undefined ? null : (
        <Text
          id={lineId}
          render={<p />}
          size="caption"
          tone={composer.notice.alert ? "danger" : "muted"}
        >
          {/* The parts are one fixed sentence, in order, so each is keyed by its place. */}
          {composer.notice.parts.map((part, index) =>
            "sessionId" in part ? (
              <AgentRef key={index} name={part.name} sessionId={part.sessionId} />
            ) : (
              <Fragment key={index}>{part.text}</Fragment>
            )
          )}
        </Text>
      )}
      {refusalLine === undefined ? null : (
        <Text id={refusalId} render={<p />} size="caption" tone="muted">
          {refusalLine}
        </Text>
      )}
    </section>
  );
}

/** Says a made send in a toast, one line with a link to its broadcast (TO1); the link carries
 *  the sessions the send left out, as the page's own move there does. */
export function useSentToast(): (created: BroadcastCreated) => void {
  const say = useNotices((state) => state.say);
  return (created) =>
    say(
      sentText(created),
      false,
      <Button
        render={<BroadcastLink id={created.id} state={{ excluded: created.excluded ?? [] }} />}
        size="xs"
        variant="ghost"
      >
        Open
      </Button>
    );
}

/** One send's row: what became of it, its message on one line, and what can be done with it. */
function SendRowView({
  send,
  restoreRefusal,
  onRetry,
  onRestore,
  onDiscard,
  onStop,
}: {
  send: SendRow;
  restoreRefusal: string | undefined;
  onRetry: () => void;
  onRestore: () => void;
  onDiscard: () => void;
  onStop: () => void;
}): ReactNode {
  const { line } = useBroadcastLine(send.body);
  // The row shows one line of the message; a pointer reader gets it whole, as upstream's does.
  const whole = useBroadcastText(send.body);
  const restoreId = useId();
  const { row } = send;
  return (
    <li className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
      {whole.reads}
      <Text role="status" size="caption" tone={send.failed ? "danger" : "muted"}>
        {send.line}
      </Text>
      <Text className="min-w-0 flex-1 truncate" size="caption" title={whole.text} tone="muted">
        {line}
      </Text>
      {row.status === "late" && !row.signingOutElsewhere ? (
        <StopTrying onStop={onStop} stopping={row.stopping} />
      ) : null}
      {row.status === "queued" ? (
        <Button onClick={onDiscard} size="xs" variant="outline">
          Discard
        </Button>
      ) : null}
      {row.status === "failed" ? (
        <>
          <Button onClick={onRetry} size="xs" variant="outline">
            Retry
          </Button>
          <Button
            aria-describedby={restoreRefusal === undefined ? undefined : restoreId}
            aria-disabled={restoreRefusal === undefined ? undefined : true}
            onClick={onRestore}
            size="xs"
            variant="outline"
          >
            Restore draft
          </Button>
          {send.discardable ? (
            <Button onClick={onDiscard} size="xs" variant="outline">
              Discard
            </Button>
          ) : null}
          {restoreRefusal === undefined ? null : (
            <Text className="basis-full" id={restoreId} size="caption" tone="muted">
              {restoreRefusal}
            </Text>
          )}
        </>
      ) : null}
    </li>
  );
}

/**
 * The page's sends not yet made, newest press first, above the composer: a send outlives the
 * composer, which goes at each press, and a made one leaves for a toast. Each row says what became of its send in upstream's words, and offers what
 * upstream's does: Stop trying a late one, Discard a queued one, Retry, Restore draft and, for one
 * Dispatch can no longer send on its own, Discard a failed one.
 */
export function BroadcastSends({
  sends,
  restoreRefusal,
  onRetry,
  onRestore,
  onDiscard,
  onStop,
}: {
  sends: readonly SendRow[];
  restoreRefusal: string | undefined;
  onRetry: (send: SendRow) => void;
  onRestore: (send: SendRow) => void;
  onDiscard: (send: SendRow) => void;
  onStop: (send: SendRow) => void;
}): ReactNode {
  return (
    <section aria-label="Sends" className="max-h-28 overflow-y-auto px-gutter py-2">
      <ul className="flex flex-col gap-1">
        {sends.map((send) => (
          <SendRowView
            key={send.id}
            onDiscard={() => onDiscard(send)}
            onRestore={() => onRestore(send)}
            onRetry={() => onRetry(send)}
            onStop={() => onStop(send)}
            restoreRefusal={restoreRefusal}
            send={send}
          />
        ))}
      </ul>
    </section>
  );
}
