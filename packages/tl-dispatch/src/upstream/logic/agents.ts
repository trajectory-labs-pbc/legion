// Upstream's reading of agents and their conversations: the groups of the Agents page, the order
// inside a group, what waits on the reader, a session's conversation as the stream holds it, and
// how its transcript is put together (which stored message a streamed turn takes over, what a `!`
// command's report is, whose message is the reader's own, and a post's corrections).
export { isShellCommandReport } from "@legion/contracts";
export {
  type AgentConversation,
  type DispatchTurn,
  dispatchTurns,
  type SessionSettingsView,
  sessionCommands,
  sessionSettingsView,
  turnSaysBody,
} from "@upstream-dispatch/features/agent-view/conversation";
export { storedMessages } from "@upstream-dispatch/features/agent-view/stored-messages";
export {
  type SwitchRequest,
  type SwitchStatus,
  switchMessageInput,
} from "@upstream-dispatch/features/agent-view/use-session-switch";
export {
  AGENT_GROUP_LABELS,
  AGENT_GROUPS,
  type AgentGroup,
  agentGroup,
} from "@upstream-dispatch/features/agents/agent-groups";
export { tallyBySession } from "@upstream-dispatch/features/agents/ask-tally";
export { orderAgents } from "@upstream-dispatch/features/agents/logic/agent-order";
export {
  deliveryModesOf,
  MODE_LABELS,
  noDeliveryLine,
} from "@upstream-dispatch/features/conversation/delivery";
export type { HeldSend } from "@upstream-dispatch/features/conversation/held-sends";
export { KEYED_SEND_LATE_TEXT } from "@upstream-dispatch/features/conversation/send-request";
export { waitingOnYou } from "@upstream-dispatch/features/inbox/BlockedOnYou";
export { isViewer } from "@upstream-dispatch/features/refs/actor";
export {
  POST_MARK_WORDS,
  type PostDeletion,
  postDeletion,
} from "@upstream-dispatch/features/refs/post-marks";
export { compareTimestamps } from "@upstream-dispatch/lib/timestamps";
