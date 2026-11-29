import type { AgentState, AgentStreamStatus } from "@/upstream/data-hooks";

/** What the header says while the live session list refills. */
export { AGENT_LIST_REFILLING } from "@/upstream/api";

// Upstream's rule for a live view's presence and silence. It is local to upstream's page module,
// which the seam cannot give without the whole page, so it is spelt here as upstream spells it,
// and tests/upstream.ts pins every text below to upstream's own.

/** What the registry's last list says of the session: it holds it as having missed its
 *  heartbeats (`unresponsive`), or no longer holds it, which this view saw it hold (`gone`). Only
 *  a read that returns a list changes it; a failed read keeps the last word. */
export type ListFact = "gone" | "unresponsive";

/** What the header's presence says: the view's connection to the session's conversation, or,
 *  for a session the registry's last list no longer holds, that fact. */
export type Presence = AgentStreamStatus | "not-listed";

/** The one wording of a session's leaving the list, as the header's title says it. */
export const LEFT_LIST_WORDS = "The live session list no longer holds this session";

const NOT_ANSWERING_WHY =
  "This session is not answering the live view: its plugin does not stream its conversation, or the session is no longer running.";

/** The empty slot while the relay hears nobody from the session. */
export const NOT_ANSWERING_EMPTY_TEXT = `${NOT_ANSWERING_WHY} Nothing appears here until it answers.`;

/** The line above the turns while the relay hears nobody from the session. */
export const NOT_ANSWERING_NOTICE = `${NOT_ANSWERING_WHY} Only the messages Dispatch keeps show here until it answers.`;

/** The registry's word on a session that missed its heartbeats, in the slot and above turns. */
export const MISSED_HEARTBEATS_TEXT =
  "This session has missed its heartbeats, so the live session list marks it unresponsive. It has not ended.";

/** The registry's word on a session it no longer holds, in the slot and above turns. */
export const LEFT_LIST_TEXT = `${LEFT_LIST_WORDS}.`;

/** The empty slot of a session that answers the view, or has not said yet: its title, and the
 *  sentence under it. */
export const NOTHING_YET_TITLE = "Nothing yet";
export const NOTHING_YET_DESCRIPTION = "This session's next turn appears here as it happens.";
export const NOTHING_YET_TEXT = `${NOTHING_YET_TITLE}. ${NOTHING_YET_DESCRIPTION}`;

/** Whether the session runs, by upstream's registry rule (`useAgentRegistry`): listed and
 *  heard, listed but past its heartbeats, not listed, or not known while the list cannot be read. */
export type RunState = AgentState;

/** The words of each running state, as upstream's agent name reads its mark. */
export const RUN_STATE_LABEL: Record<RunState, string> = {
  "not-running": "Not running",
  running: "Running",
  unknown: "Running state unknown",
  unresponsive: "Unresponsive",
};

/** What the transcript says of a silent session: in its empty slot, and above its turns. */
export interface SilenceTexts {
  readonly empty: string;
  readonly notice: string;
}

/** How the header draws a presence: its words, its title, and its dot's tone. A `connection`
 *  presence is read to a screen reader after "Connection: "; the list's is its words alone. */
export interface PresenceView {
  readonly kind: "connection" | "list";
  readonly label: string;
  readonly title: string;
  readonly tone: "live" | "waiting" | "failed";
}

const connection = (label: string, tone: PresenceView["tone"]): PresenceView => ({
  kind: "connection",
  label,
  title: `Connection to the session's conversation: ${label}`,
  tone,
});

export const PRESENCE: Record<Presence, PresenceView> = {
  connecting: connection("Connecting to the session", "waiting"),
  live: connection("Live", "live"),
  "not-answering": connection("Not answering", "failed"),
  "not-listed": {
    kind: "list",
    label: "Not in the session list",
    title: LEFT_LIST_WORDS,
    tone: "failed",
  },
  reconnecting: connection("Reconnecting", "waiting"),
  unavailable: connection("This session's conversation is unavailable", "failed"),
};

/** The header's dot: whether the session runs, in upstream's words, then the view's connection
 *  to it, in one name and one tooltip. */
export interface HeaderDot {
  readonly label: string;
  readonly title: string;
  readonly tone: PresenceView["tone"];
}

/** The dot's words and tone: the run state alone where no presence stands, and the danger tone
 *  while the list holds the session as having missed its heartbeats. */
export function headerDot(runState: RunState, presence: Presence | undefined): HeaderDot {
  const run = RUN_STATE_LABEL[runState];
  const tone = runState === "unresponsive" ? "failed" : undefined;
  if (presence === undefined) return { label: run, title: run, tone: tone ?? "waiting" };
  const view = PRESENCE[presence];
  const said = view.kind === "connection" ? `Connection: ${view.label}` : view.label;
  return { label: `${run}. ${said}`, title: `${run}. ${view.title}`, tone: tone ?? view.tone };
}

/**
 * What the header's presence says, or undefined for none. A refusal, a lost socket and the
 * relay's Not answering stand as they are. Over a connection that stands, a session the list no
 * longer holds reads as that fact rather than Live, and one it holds as unresponsive gets no
 * presence: the unresponsive note is the header's word on it, never beside Live.
 */
export function livePresence(
  status: AgentStreamStatus,
  listFact: ListFact | undefined
): Presence | undefined {
  if (status !== "live" && status !== "connecting") return status;
  if (listFact === "unresponsive") return undefined;
  return listFact === "gone" ? "not-listed" : status;
}

const LIST_FACT_TEXT: Record<ListFact, string> = {
  gone: LEFT_LIST_TEXT,
  unresponsive: MISSED_HEARTBEATS_TEXT,
};

/**
 * What the transcript says of the session's silence, or undefined while nothing says it is
 * silent. The relay (`relaySilent`, its last answer, which a reconnect does not take back) and
 * the registry (`listFact`) each notice in their own time, so either is enough; where both hold,
 * the relay's reason comes first and the registry's sentence after it.
 */
export function silenceTexts(
  relaySilent: boolean,
  listFact: ListFact | undefined
): SilenceTexts | undefined {
  const listed = listFact === undefined ? undefined : LIST_FACT_TEXT[listFact];
  if (!relaySilent) return listed === undefined ? undefined : { empty: listed, notice: listed };
  if (listed === undefined) {
    return { empty: NOT_ANSWERING_EMPTY_TEXT, notice: NOT_ANSWERING_NOTICE };
  }
  return {
    empty: `${NOT_ANSWERING_EMPTY_TEXT} ${listed}`,
    notice: `${NOT_ANSWERING_NOTICE} ${listed}`,
  };
}
