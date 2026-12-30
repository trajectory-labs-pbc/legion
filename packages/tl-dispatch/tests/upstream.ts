// The tests' one door to upstream besides the seam: its test helpers, and the modules that only
// tests read. A module that the seam gives is read through the seam, its test-only names included.
export { DISPATCH_HREF_REFERENCES } from "@legion/contracts";
export { contrastRatio, type Oklch } from "@legion/design/checks/contrast";
export { quietConsoleError } from "@upstream-dispatch/__tests__/act-warnings";
export { holdNotifications } from "@upstream-dispatch/__tests__/commits";
export { onFakeClock, realClock, settle, tick } from "@upstream-dispatch/__tests__/fake-clock";
export { heldSession } from "@upstream-dispatch/__tests__/held-session";
export { keyedAttempt } from "@upstream-dispatch/__tests__/keyed-attempt";
export { installFakeLiveSockets } from "@upstream-dispatch/__tests__/live-socket-harness";
export { answerRequests } from "@upstream-dispatch/__tests__/network";
export { renderWithQueries } from "@upstream-dispatch/__tests__/query-provider";
export { answerRoute } from "@upstream-dispatch/__tests__/send-answers";
export { stopTheLateWrite } from "@upstream-dispatch/__tests__/stop-late-write";
export { userOnFakeClock } from "@upstream-dispatch/__tests__/user";
export { deliverySettingsQuery } from "@upstream-dispatch/api/queries";
export { StatusPill } from "@upstream-dispatch/components/list/status";
export { LabelPill } from "@upstream-dispatch/components/Pill";
export { GrantsSection } from "@upstream-dispatch/features/credentials/GrantsSection";
export { DeliverySettingsForm } from "@upstream-dispatch/features/delivery/DeliverySettingsForm";
export { answerDraft, setAnswerDraft } from "@upstream-dispatch/features/inbox/answer-drafts";
export { isDecisionAsk } from "@upstream-dispatch/features/inbox/ask-decision";
export { waitingOnYou } from "@upstream-dispatch/features/inbox/BlockedOnYou";
export { createDraftStore, DRAFT_KEPT_UNITS } from "@upstream-dispatch/features/inbox/draft-store";
export { issueAsk } from "@upstream-dispatch/features/inbox/inbox-fixture";
export { commentRecord } from "@upstream-dispatch/features/issue-page/composer-fixture";
export { UnreadDot } from "@upstream-dispatch/features/project/UnreadDot";
// Functions of the reference preview's module; a widget file gives only marked components, or a name `UNMARKED` lists.
export { closeRefPreview } from "@upstream-dispatch/features/refs/RefPreview";
export { referenceTriggerProps } from "@upstream-dispatch/features/refs/reference-trigger";
export { agentRow, replyRow } from "@upstream-dispatch/features/threads/replies-fixture";
export {
  ASK_BLOCK_PILL_BLOCKING_BG,
  askBlockTint,
  askUrgencyAccent,
  BADGE_LOW_BG,
  BORDER_DEFAULT,
  BORDER_STRONG,
  CALLOUT_DANGER_BG,
  CARD_HOVER_ACCENT,
  CONTRAST_CHECKS,
  type ColorPair,
  DANGER_HOVER_BORDER,
  DANGER_HOVER_TEXT,
  DANGER_TEXT,
  decisionUnsureBorder,
  iconRailActive,
  issueStatusScale,
  LINK,
  LINK_HOVER,
  PAGE_COLORS,
  pageComposer,
  pageFocusedRow,
  pageFoldedHalo,
  pageMenu,
  pageOwnWordsRule,
  primaryButtonDisabled,
  SUCCESS_HOVER_TEXT,
  SUCCESS_TEXT,
  SURFACE,
  SURFACE_MUTED,
  SURFACE_RECESSED,
  selectedCardBg,
  selectedCardBorder,
  TEXT_DISABLED,
  TEXT_MUTED,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  THEME_COLORS,
} from "@upstream-dispatch/theme/classes";
export {
  borderDefault,
  card,
  pageLineBorder,
  primaryButtonBg,
  railBg,
  railBorder,
  railText,
} from "@upstream-dispatch/theme/shell-classes";
