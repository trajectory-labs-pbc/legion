import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { api } from "@/upstream/api";
import {
  type BroadcastCreated,
  type BroadcastExclusion,
  type BroadcastRecipient,
  DELIVERY_CAPABILITIES,
  type MessageDeliveryMode,
} from "@/upstream/contract";
import { useAgents, useAgentText, useBroadcastComposition } from "@/upstream/data-hooks";
import {
  type AgentPart,
  type BroadcastSendRow,
  broadcastDelivery,
  broadcastRows,
  broadcastSendState,
  composedBroadcast,
  deliveryOutcomeState,
  enqueueBroadcast,
  MODE_LABELS,
  matchingSelection,
  selectionSummary,
} from "@/upstream/logic/broadcasts";
import { dispatchWritingBox } from "@/upstream/logic/refs";
import {
  SendExpiredError,
  SendInterruptedError,
  SendStoppedError,
  useSubmitGuard,
  useWriteSelection,
  useWrites,
} from "@/upstream/writes";

import type { Body } from "./broadcasts";

export type { BroadcastCreated };

const countOfAgents = (count: number) => `${count} ${count === 1 ? "agent" : "agents"}`;

/** A mode the composer offers, in upstream's word for it. */
export interface ModeChoice {
  readonly mode: MessageDeliveryMode;
  readonly label: string;
}

export const MODE_CHOICES: readonly ModeChoice[] = DELIVERY_CAPABILITIES.map((mode) => ({
  mode,
  label: MODE_LABELS[mode],
}));

/** A selected session as the composer names it: why the send leaves it out, or why the list
 *  cannot vouch for it, when either holds. */
export interface Recipient {
  readonly sessionId: string;
  readonly name: string;
  readonly note: string | undefined;
  readonly excluded: boolean;
}

/** A piece of a composer line: words, or an agent the line names, which it links to. */
export type LinePart =
  | { readonly text: string }
  | { readonly sessionId: string; readonly name: string };

/** What a pick in the message box writes, in upstream's words for the broadcast box. */
export const BROADCAST_HINT = dispatchWritingBox("broadcast", "broadcast").hint;

/** The broadcast a selection is waiting to become, as the composer draws it. */
export interface Composer {
  readonly heading: string;
  readonly recipients: readonly Recipient[];
  readonly draft: string;
  readonly setDraft: (draft: string) => void;
  readonly delivery: MessageDeliveryMode;
  readonly setDelivery: (delivery: MessageDeliveryMode) => void;
  /** The one line under the message: the limit or the Excluded line, which reads as an alert,
   *  or the mode the selection takes when it is not BTW, which does not. `parts` is the line as
   *  drawn, each agent it names a link; `text` is the same line as words. */
  readonly notice:
    | { readonly parts: readonly LinePart[]; readonly text: string; readonly alert: boolean }
    | undefined;
  /** Send's words: `Send to N`, or `No recipient`. */
  readonly sendLabel: string;
  /** Why Send refuses, while it does. */
  readonly refusal: string | undefined;
  readonly send: () => void;
}

/** The Agents list's selection: what is ticked, and its toggles. Selection is what the reader
 *  ticked, not what the filters show, so a row a later filter hides stays selected and named. */
export interface AgentSelection {
  readonly selected: ReadonlySet<string>;
  /** Ticks the sessions, or clears them with `on` false; every other session keeps its tick. */
  readonly set: (sessionIds: readonly string[], on: boolean) => void;
  /** Ticks every session the filters match, a folded group's included; every other tick stays. */
  readonly selectAll: () => void;
  readonly clear: () => void;
  /** Whether every session the filters match is ticked. */
  readonly allMatching: boolean;
  /** The bar's line, in upstream's words: how much of what the filters match is selected, then
   *  the selected sessions a filter hides and those gone from the list, which a send still
   *  names. */
  readonly summary: string;
}

/** One send in the strip, as its row draws it. */
export interface SendRow {
  readonly id: number;
  /** The row's words while its send is not made: queued, sending, still sending, or why it
   *  ended. A made one's are `useSentLine`'s. */
  readonly line: string;
  readonly failed: boolean;
  /** A failed send Dispatch can no longer make on its own (interrupted by a reload, or its key
   *  expired), which Discard drops. */
  readonly discardable: boolean;
  /** The message the row shows on one line: the body Dispatch stored, else the draft it holds. */
  readonly body: Body;
  readonly row: BroadcastSendRow;
}

/** The broadcast to open once a send of this visit is made, with the sessions it left out. */
export interface Opened {
  readonly id: string;
  readonly excluded: readonly BroadcastExclusion[];
}

/** Why sending to `count` ended, in upstream's words. Both named refusals extend
 *  `SendStoppedError`, so each is read before it. */
function endedReason(error: Error, count: string): string {
  if (error instanceof SendInterruptedError) return error.message;
  if (error instanceof SendExpiredError) return `Sending to ${count} ended: ${error.message}`;
  if (error instanceof SendStoppedError) return `Stopped sending to ${count}: ${error.message}`;
  return `Could not send to ${count}: ${error.message}`;
}

/** How a made broadcast's deliveries stand, from each recipient's latest attempt. */
function deliveriesText(states: readonly (string | undefined)[]): string {
  const count = (wanted: string) => states.filter((state) => state === wanted).length;
  if (count("pending") > 0) return ` — delivering to ${countOfAgents(count("pending"))}…`;
  if (count("failed") > 0) return ` — not delivered to ${countOfAgents(count("failed"))}`;
  if (count("queued") > 0) return ` — queued for ${countOfAgents(count("queued"))} not running`;
  return " — delivered";
}

/** A made broadcast's line: how many it reached (`reached`, which links the broadcast), then how
 *  many it left out and how its deliveries stand (`rest`), read again as the live feed reports each
 *  delivery (`["broadcast"]`). */
export function useSentLine(created: BroadcastCreated): { reached: string; rest: string } {
  const read = useQuery({
    initialData: created,
    queryFn: () => api.getBroadcast(created.id),
    queryKey: ["broadcast", created.id],
  }).data;
  const states = (read.recipients ?? []).map((recipient: BroadcastRecipient) => {
    const state = (recipient.message.deliveries ?? []).at(-1)?.state;
    return state === undefined ? undefined : deliveryOutcomeState(state);
  });
  const excluded = (created.excluded ?? []).length;
  return {
    reached: `Sent to ${countOfAgents((created.recipients ?? []).length)}`,
    rest: `${excluded === 0 ? "" : `, ${excluded} excluded`}${deliveriesText(states)}`,
  };
}

function sendRow(row: BroadcastSendRow): SendRow {
  const count = countOfAgents(row.send.input.session_ids.length);
  const held =
    row.signingOutElsewhere &&
    (row.status === "queued" || row.status === "sending" || row.status === "late");
  const line = held
    ? `Waiting for a sign-out in another tab: to ${count}`
    : row.status === "queued"
      ? `Queued: to ${count}`
      : row.status === "sending"
        ? `Sending to ${count}…`
        : row.status === "late"
          ? `Still sending to ${count} — Dispatch has not confirmed it yet. It keeps trying, and the broadcast is made once.`
          : row.status === "failed"
            ? endedReason(row.error, count)
            : "";
  return {
    id: row.id,
    line,
    failed: row.status === "failed",
    discardable:
      row.status === "failed" &&
      (row.error instanceof SendInterruptedError || row.error instanceof SendExpiredError),
    body:
      row.status === "sent"
        ? { markdown: row.created.body, tree: row.created.body_tree }
        : { markdown: row.send.input.body, tree: undefined },
    row,
  };
}

/**
 * The Agents page's broadcast: the selection, the composition, and the sends, as upstream's page
 * holds them (`useBroadcastComposition`, `broadcast-queue.ts`). Send hands its request to the
 * write store's line at the press and empties the composer; the sends go one at a time, each
 * under its key until Dispatch decides it, and a send outlives the composer. Once the only send
 * the strip lists is made, and it was pressed on this visit while nothing new is being written,
 * `onOpen` gets its broadcast for the page to open, as upstream's page does; with any other send
 * listed the page stays and each row links its broadcast. A made row leaves with the page; a
 * failed one stays until Retry, Restore draft or, for one a reload interrupted, Discard.
 */
export function useBroadcastSending(
  /** The sessions the list's filters match, a folded group's included. */
  matching: readonly string[],
  onOpen: (opened: Opened) => void
): {
  selection: AgentSelection;
  composer: Composer | undefined;
  sends: readonly SendRow[];
  /** Restore draft's refusal while a draft or selection would be replaced by it. */
  restoreRefusal: string | undefined;
  retry: (row: SendRow) => void;
  restore: (row: SendRow) => void;
  discard: (row: SendRow) => void;
  stop: (row: SendRow) => void;
} {
  const composition = useBroadcastComposition();
  const { draft, selected, setSelected } = composition;
  const { agents, current, refilling } = useAgents(true, true);
  const text = useAgentText();
  const writes = useWrites();
  const rows = useWriteSelection("broadcasts", broadcastRows);
  const [openedAt] = useState(Date.now);
  const press = useSubmitGuard();
  const composing = draft.trim() !== "" || selected.size > 0;
  const composingNow = useRef(composing);
  const open = useRef(onOpen);
  useLayoutEffect(() => {
    composingNow.current = composing;
    open.current = onOpen;
  });
  useEffect(() => {
    const [only, ...others] = rows;
    if (
      only === undefined ||
      others.length > 0 ||
      only.status !== "sent" ||
      only.submittedAt < openedAt ||
      composingNow.current
    ) {
      return;
    }
    // The exclusions travel with the move: they are a fact of this send, not of the broadcast.
    open.current({ id: only.created.id, excluded: only.created.excluded ?? [] });
  }, [openedAt, rows]);
  // A sent row leaves with the page.
  useEffect(
    () => () => {
      for (const row of broadcastRows(writes.rows())) {
        if (row.status === "sent") writes.letGo(row.id);
      }
    },
    [writes]
  );
  const guarded = (run: () => void) => {
    press.guard(run);
    setTimeout(press.release, 0);
  };

  // Until the sender picks a mode, the broadcast goes in the one its selection takes.
  const defaultDelivery = broadcastDelivery(
    agents.flatMap((agent) => (selected.has(agent.session_id) ? [agent.capabilities ?? []] : []))
  );
  const delivery = composition.restored?.input.delivery ?? composition.delivery ?? defaultDelivery;
  const words = (parts: readonly AgentPart[]) => parts.map(text.part).join("");
  const line = (parts: readonly AgentPart[], urgent: boolean) => ({
    parts: parts.map(
      (part): LinePart =>
        typeof part !== "string" && "sessionId" in part
          ? { sessionId: part.sessionId, name: text.part(part) }
          : { text: text.part(part) }
    ),
    text: words(parts),
    alert: urgent,
  });

  let composer: Composer | undefined;
  if (selected.size > 0 && agents.length > 0) {
    const composed = composedBroadcast(
      { ...composition, delivery },
      { agents, current, refilling }
    );
    const { excluded, recipients, unchecked } = composed.plan;
    const state = broadcastSendState(composed.plan, delivery, draft);
    const defaulted = composition.delivery === null;
    const asideOnly =
      defaulted && delivery === "aside"
        ? agents.filter(
            (agent) =>
              selected.has(agent.session_id) &&
              (agent.capabilities ?? []).includes("aside") &&
              !(agent.capabilities ?? []).includes("btw")
          )
        : [];
    const notice =
      state.notice !== null
        ? line(state.notice, true)
        : asideOnly.length > 0
          ? line(
              [
                "Sending as Aside: ",
                ...asideOnly.flatMap((agent, index): AgentPart[] => [
                  ...(index === 0 ? [] : [" and "]),
                  { sessionId: agent.session_id, storedTitle: agent.title },
                ]),
                ` ${asideOnly.length > 1 ? "do" : "does"} not advertise BTW.`,
              ],
              false
            )
          : undefined;
    composer = {
      heading: `Broadcast to ${recipients.length} of ${selected.size} selected`,
      recipients: [...selected].map((sessionId) => {
        const agent = agents.find((candidate) => candidate.session_id === sessionId);
        const left = excluded.find((item) => item.sessionID === sessionId);
        const note = left ?? unchecked.find((item) => item.sessionID === sessionId);
        return {
          sessionId,
          name: text.sessionText(sessionId, agent?.title),
          note: note?.reason,
          excluded: left !== undefined,
        };
      }),
      draft,
      setDraft: composition.setDraft,
      delivery,
      setDelivery: composition.setDelivery,
      notice,
      sendLabel: state.label,
      refusal: state.refusal === null ? undefined : words(state.refusal),
      send: () => {
        if (state.refusal !== null) return;
        const send = {
          input: composed.input,
          key: composed.key,
          picked: !defaulted,
          selected: [...selected],
        };
        guarded(() => enqueueBroadcast(writes, send));
        composition.sent();
      },
    };
  }

  const matchingAgents = agents.filter((agent) => matching.includes(agent.session_id));
  const matched = matchingSelection(agents, matchingAgents, selected);

  return {
    selection: {
      selected,
      set: (sessionIds, on) =>
        setSelected((now) => {
          const next = new Set(now);
          for (const sessionId of sessionIds) {
            if (on) next.add(sessionId);
            else next.delete(sessionId);
          }
          return next;
        }),
      selectAll: () =>
        setSelected((now) => new Set([...now, ...matchingAgents.map((a) => a.session_id)])),
      clear: () => setSelected(() => new Set()),
      allMatching: matched.state === "all",
      summary: selectionSummary(matched),
    },
    composer,
    sends: rows.map(sendRow),
    restoreRefusal: composing
      ? "Restore draft would replace the broadcast you have started. Send it, or clear its message and selection, first."
      : undefined,
    retry: (row) => guarded(() => writes.retry(row.id)),
    restore: (row) => {
      if (composing || row.row.status !== "failed") return;
      writes.discard(row.id);
      composition.restore(row.row.send, row.row.error);
    },
    discard: (row) => void writes.discard(row.id),
    stop: (row) => void writes.stop(row.id),
  };
}
