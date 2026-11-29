// Upstream's reading of a broadcast and of one message's delivery: each recipient's attempts,
// what each says, the retry a failed or stranded one is offered, and the sessions a send left out.
export { DELETED_POST_DELIVERY_ERROR } from "@legion/contracts";
export { deliveryAttempts } from "@upstream-dispatch/features/agents/attempts";
export { excludedParts } from "@upstream-dispatch/features/agents/broadcast-plan";
export {
  capabilityLabel,
  deliveryMode,
  duplicateText,
  endedByDeleteText,
  failureGuidance,
  isSafeRetry,
  MODE_LABELS,
  queuedParts,
  strandedRetryGuidance,
  withGuidance,
} from "@upstream-dispatch/features/conversation/delivery";
export {
  capabilitiesForTarget,
  type TargetedMessageAttempt,
} from "@upstream-dispatch/features/conversation/TargetedMessageCard";
export type { AgentPart } from "@upstream-dispatch/features/refs/AgentName";
export { textSourceOf } from "@upstream-dispatch/features/refs/text-references";
