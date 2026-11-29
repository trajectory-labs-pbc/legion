// Upstream's hooks and stores of server and session data that the fork reads.

export {
  liveViewsOf,
  useLiveViewState,
  useLiveViews,
  useMountedLiveViews,
} from "@upstream-dispatch/features/agent-view/live-views";
export { useLiveFollow } from "@upstream-dispatch/features/agent-view/use-live-follow";
export { useSessionSwitch } from "@upstream-dispatch/features/agent-view/use-session-switch";
export {
  type AgentStreamStatus,
  useAgentStream,
} from "@upstream-dispatch/features/agent-view/useAgentStream";
export { useFrameCoalesced } from "@upstream-dispatch/features/agent-view/useFrameCoalesced";
export {
  type BroadcastComposition,
  useBroadcastComposition,
} from "@upstream-dispatch/features/agents/broadcast-composition";
export {
  legacyPinnedIds,
  pinnedAgentSessions,
  useAgentPinWrite,
  usePinnedAgents,
} from "@upstream-dispatch/features/agents/pins";
export {
  totalUnreadReplies,
  unreadRepliesLabel,
  useMarkRepliesRead,
  useMarkShownRepliesRead,
} from "@upstream-dispatch/features/agents/unread";
export {
  draftStoresSignedIn,
  draftStoresSignedOut,
} from "@upstream-dispatch/features/conversation/unsent-drafts";
export { useAgents } from "@upstream-dispatch/features/conversation/useAgents";
export {
  type SessionSends,
  useSessionSends,
} from "@upstream-dispatch/features/conversation/useSessionSends";
export { useNeedsYouCount } from "@upstream-dispatch/features/inbox/BlockedOnYou";
export { useFoldedGroups } from "@upstream-dispatch/features/inbox/preferences";
export { useAgentText } from "@upstream-dispatch/features/refs/AgentName";
export {
  type AgentState,
  useAgentRegistry,
  useRegistryPolling,
} from "@upstream-dispatch/features/refs/agent-registry";
export { usePlainHeadline } from "@upstream-dispatch/features/refs/plain-text";
export { type RefPicker, useRefPicker } from "@upstream-dispatch/features/refs/useRefPicker";
export { readRecents, useRecordRecents } from "@upstream-dispatch/features/search/recents";
export type { UnsentChange } from "@upstream-dispatch/features/shell/sign-in-channel";
export {
  SIGN_OUT_SETTLE_MS,
  SignInChannel,
} from "@upstream-dispatch/features/shell/sign-in-channel";
export {
  legacyPinnedAgentsKey,
  userPreferenceStorageKey,
  useUserPreference,
} from "@upstream-dispatch/features/shell/userPreference";
export { useSettled } from "@upstream-dispatch/hooks/useSettled";
