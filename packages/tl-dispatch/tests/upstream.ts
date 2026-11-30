// The tests' one door to upstream besides the seam: its test helpers, and the modules that only
// tests read. A module that the seam gives is read through the seam, its test-only names included.
export { DISPATCH_HREF_REFERENCES } from "@legion/contracts";
export { quietConsoleError } from "@upstream-dispatch/__tests__/act-warnings";
// The tree the server reads a stored text into, read by the page's own engine once it is warm.
export { displayTree } from "@upstream-dispatch/__tests__/display-trees";
export { onFakeClock, realClock, settle, tick } from "@upstream-dispatch/__tests__/fake-clock";
export { nextFrame } from "@upstream-dispatch/__tests__/frames";
export { keyedAttempt } from "@upstream-dispatch/__tests__/keyed-attempt";
export {
  errorFrame,
  installFakeLiveSockets,
  seedDeliveryReads,
  snapshotFrame,
} from "@upstream-dispatch/__tests__/live-socket-harness";
export { answerRequests } from "@upstream-dispatch/__tests__/network";
export { renderWithQueries } from "@upstream-dispatch/__tests__/query-provider";
// The documents' editor a test drives through its own transactions, and the runtime that records it.
export { recordedEditors, writeAtEnd } from "@upstream-dispatch/__tests__/recorded-editors";
export { stopTheLateWrite } from "@upstream-dispatch/__tests__/stop-late-write";
export { userOnFakeClock } from "@upstream-dispatch/__tests__/user";
export { LabelPill, StatusPill } from "@upstream-dispatch/components/Pill";
// The live view's presence and silence texts, which the fork spells (src/data/agent-presence.ts)
// because their page module is upstream's whole live view.
export * as upstreamLiveView from "@upstream-dispatch/features/agent-view/AgentConversationPage";
export { GrantsSection } from "@upstream-dispatch/features/credentials/GrantsSection";
export { DeliverySettingsForm } from "@upstream-dispatch/features/delivery/DeliverySettingsForm";
// The search palette's answers as the server reads them, and the attribute a document's block
// carries, which the palette's scope reads at the cursor.
export { BLOCK_ID_ATTRIBUTE } from "@upstream-dispatch/features/doc/block-id";
export {
  DocumentRuntime,
  type DocumentRuntimeValue,
} from "@upstream-dispatch/features/doc/runtime";
// The block schema a document's page builds its editor with, for a test that mounts the editor.
export { compiledBlockSchema } from "@upstream-dispatch/features/doc/schema";
export { answerDraft, setAnswerDraft } from "@upstream-dispatch/features/inbox/answer-drafts";
export { isDecisionAsk } from "@upstream-dispatch/features/inbox/ask-decision";
export { createDraftStore, DRAFT_KEPT_UNITS } from "@upstream-dispatch/features/inbox/draft-store";
export { issueAsk } from "@upstream-dispatch/features/inbox/inbox-fixture";
// The margin's issue, CORE-1, with its spec as its one document, and a comment on its words.
export {
  comment as marginComment,
  issue as marginIssue,
  specArtifact as marginSpec,
} from "@upstream-dispatch/features/margin/margin-fixture";
export { UnreadDot } from "@upstream-dispatch/features/project/UnreadDot";
export { AgentName as UpstreamAgentName } from "@upstream-dispatch/features/refs/AgentName";
export { warmMarkdownRenderer } from "@upstream-dispatch/features/refs/markdown-engine";
// Functions of the reference preview's module; a widget file gives only marked components, or a name `UNMARKED` lists.
export {
  closeRefPreview,
  referenceTriggerProps,
} from "@upstream-dispatch/features/refs/RefPreview";
export { searchAnswer } from "@upstream-dispatch/features/search/search-fixture";
export { agentRow, replyRow } from "@upstream-dispatch/features/threads/replies-fixture";
export { useFootInset } from "@upstream-dispatch/hooks/useFootInset";
export {
  ASK_BLOCK_PILL_BLOCKING_BG,
  ASK_BLOCK_PILL_HIGH_BG,
  ASK_BLOCK_PILL_MED_BG,
  askBlockTint,
  askUrgencyAccent,
  BORDER_DEFAULT,
  BORDER_STRONG,
  borderDefault,
  CALLOUT_DANGER_BG,
  CALLOUT_INFO_BG,
  CALLOUT_WARNING_BG,
  CARD_HOVER_ACCENT,
  CONTRAST_CHECKS,
  CONTROL_HOVER_ACCENT,
  type ColorPair,
  card,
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
  pageLineBorder,
  pageOwnWordsRule,
  primaryButtonBg,
  primaryButtonDisabled,
  railBg,
  railBorder,
  railText,
  SUCCESS_HOVER_TEXT,
  SUCCESS_TEXT,
  SURFACE,
  SURFACE_MUTED,
  selectedCardBg,
  selectedCardBorder,
  TEXT_DISABLED,
  TEXT_MUTED,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "@upstream-dispatch/theme/classes";
export { contrastRatio, type Oklch } from "@upstream-dispatch/theme/contrast";
