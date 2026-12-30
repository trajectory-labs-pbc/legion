// Upstream's Inbox logic, unchanged. Only src/data/inbox reads it, and no file of the Inbox, the
// parts or the Inbox's data declares one of these names (tests/inbox-copies.test.ts).

export {
  awaitsDecision,
  INBOX_THREAD_TYPES,
  inboxThreadRow,
} from "@legion/contracts/dispatch-api-constants";
export { SEARCH_QUERY_MAX } from "@legion/contracts/dispatch-tools-constants";
export type { InboxThreadType } from "@upstream-dispatch/api/types";
export { pressMadeIn } from "@upstream-dispatch/components/focus-place";
export { askUrgency, URGENCY_LABELS } from "@upstream-dispatch/components/list/urgency-words";
export { searchWords } from "@upstream-dispatch/features/agents/agent-search";
export { storeAgentState } from "@upstream-dispatch/features/agents/unread";
export type { CredentialRequests } from "@upstream-dispatch/features/credentials/pending";
export {
  AskAssignWritesContext,
  AskAssignWritesProvider,
} from "@upstream-dispatch/features/inbox/AssignToMe";
export { answerAskInput } from "@upstream-dispatch/features/inbox/answer-ask";
export {
  answerChangeUnderWay,
  changedAskOf,
  useAnswerChanges,
} from "@upstream-dispatch/features/inbox/answer-changes";
export {
  answerDraft,
  answerDraftsSignedIn,
  answerDraftsSignedOut,
  reloadAnswerDrafts,
  setAnswerDraft,
  useAnswerDraft,
} from "@upstream-dispatch/features/inbox/answer-drafts";
export { outsideAskCard } from "@upstream-dispatch/features/inbox/ask-card";
export { askArtifactId } from "@upstream-dispatch/features/inbox/ask-comment";
export { askIssueKey } from "@upstream-dispatch/features/inbox/ask-name";
export {
  beginInboxFetch,
  clearPendingAskThreadInvalidation,
  finishInboxFetch,
  hasPendingAskThreadInvalidation,
  markPendingAskThreadInvalidation,
  markPendingAskThreadsOnIssue,
} from "@upstream-dispatch/features/inbox/ask-thread-freshness";
export { useInboxWrites } from "@upstream-dispatch/features/inbox/ask-writes";
export type {
  DraftStore,
  NotKeptReason,
  StoreName,
} from "@upstream-dispatch/features/inbox/draft-store";
export {
  createDraftStore,
  DRAFT_KEPT_UNITS,
  STORE_KEPT_UNITS,
  useDraftsNotKept,
} from "@upstream-dispatch/features/inbox/draft-store";
export type {
  GroupingContext,
  InboxGroup,
} from "@upstream-dispatch/features/inbox/grouping";
export {
  ALL_GROUP_KEY,
  DIMENSION_LABELS,
  dimensionValue,
  dimensionValueLabel,
  filterCounts,
  group,
  inFieldFilter,
  LATER_GROUP_KEY,
  sortRows,
  TYPE_LABELS,
} from "@upstream-dispatch/features/inbox/grouping";
export { GROUP_PAGE } from "@upstream-dispatch/features/inbox/InboxGroups";
export type { InboxRoute } from "@upstream-dispatch/features/inbox/inbox-route";
export { ROW_ATTRIBUTE, ROW_SELECTOR } from "@upstream-dispatch/features/inbox/inbox-row";
export { matchesInboxSearch } from "@upstream-dispatch/features/inbox/inbox-search";
export { changeEndAfterKeep } from "@upstream-dispatch/features/inbox/keep-start";
export type { InboxListRow } from "@upstream-dispatch/features/inbox/list-row";
export {
  askProject,
  askWaitingOnPerson,
  rowAssignee,
  rowId,
  rowLastActivityAt,
  rowPriority,
  rowProject,
  rowType,
  rowUrgency,
  threadOwner,
  threadReferenceRoute,
} from "@upstream-dispatch/features/inbox/list-row";
export type { MarkAllRead } from "@upstream-dispatch/features/inbox/mark-all";
export {
  applyMarkAll,
  MARK_ALL_REFUSED_TEXT,
  MARK_ALL_STOPPED_TEXT,
  markAllReadBody,
  marksThread,
  readRow,
  useMarkAllRead,
} from "@upstream-dispatch/features/inbox/mark-all";
export { useMotionHold } from "@upstream-dispatch/features/inbox/motion-hold";
export {
  AskAnswerWritesContext,
  AskClarificationWritesContext,
  AskDeclineWritesContext,
  AskReplyWritesContext,
  useOutstandingAnswerWrites,
} from "@upstream-dispatch/features/inbox/outstanding-answers";
export { invalidateOwnerReads } from "@upstream-dispatch/features/inbox/owner-reads";
export type { SectionHold } from "@upstream-dispatch/features/inbox/pane-placement";
export { holdSection, PANE_READER_MOVE } from "@upstream-dispatch/features/inbox/pane-placement";
export type {
  PaneSelection,
  PaneSelectionOptions,
} from "@upstream-dispatch/features/inbox/pane-selection";
export { usePaneSelection } from "@upstream-dispatch/features/inbox/pane-selection";
export { useFoldedGroups } from "@upstream-dispatch/features/inbox/preferences";
export {
  INBOX_REPLY_BOX,
  PANE_SCROLLER_SELECTOR,
  useReadingViewLanding,
} from "@upstream-dispatch/features/inbox/ReadingView";
export {
  clearReplyDraft,
  reloadReplyDrafts,
  replyDraftsSignedIn,
  replyDraftsSignedOut,
  setReplyDraft,
  useReplyDraft,
} from "@upstream-dispatch/features/inbox/reply-drafts";
export { RowsLeftContext } from "@upstream-dispatch/features/inbox/rows-left";
export { ROW_SNOOZE_SELECTOR } from "@upstream-dispatch/features/inbox/SnoozeControl";
export type { InboxSection } from "@upstream-dispatch/features/inbox/sections";
export {
  EVERYONE_FILTER_VALUE,
  INBOX_SECTIONS,
  inAssigneeFilter,
  isMine,
  isOwnList,
  isUnassigned,
  sectionOf,
  sectionTitles,
  UNASSIGNED_FILTER_VALUE,
} from "@upstream-dispatch/features/inbox/sections";
export type { PlacedRow } from "@upstream-dispatch/features/inbox/selection-place";
export type { SnoozePreset } from "@upstream-dispatch/features/inbox/snooze";
export {
  isIndefinite,
  isSnoozed,
  SNOOZE_INDEFINITE,
  SNOOZE_PRESETS,
} from "@upstream-dispatch/features/inbox/snooze";
export {
  threadReplyWritten,
  threadSendRefused,
} from "@upstream-dispatch/features/inbox/ThreadBody";
export { useAskAnswerForm } from "@upstream-dispatch/features/inbox/useAskAnswerForm";
export type { AskHandOnWrite } from "@upstream-dispatch/features/inbox/useAskHandOn";
export {
  AskHandOnWritesContext,
  useAskHandOn,
  useAskHandOnWrites,
} from "@upstream-dispatch/features/inbox/useAskHandOn";
export type {
  AskSnoozeFailure,
  AskSnoozeManyWrite,
} from "@upstream-dispatch/features/inbox/useAskSnooze";
export {
  AskSnoozeContext,
  AskSnoozeWritesProvider,
  useAskSnoozeMany,
} from "@upstream-dispatch/features/inbox/useAskSnooze";
export { useInboxCount } from "@upstream-dispatch/features/inbox/useInboxCount";
export type {
  InboxDismiss,
  InboxDismissInput,
  InboxDismissRow,
} from "@upstream-dispatch/features/inbox/useInboxDismiss";
export {
  dismissesThread,
  dismissRefusalText,
  dismissRow,
  dismissStoppedText,
  dismissThreadRow,
  inboxDismissBody,
  useInboxDismiss,
} from "@upstream-dispatch/features/inbox/useInboxDismiss";
export { DEFAULT_LIST_WIDTH, useListWidth } from "@upstream-dispatch/features/inbox/useInboxLayout";
export type { InboxSelection } from "@upstream-dispatch/features/inbox/useInboxSelection";
export { useInboxSelection } from "@upstream-dispatch/features/inbox/useInboxSelection";
export type { InboxThreadRows } from "@upstream-dispatch/features/inbox/useInboxThreadRows";
export { useInboxThreadRows } from "@upstream-dispatch/features/inbox/useInboxThreadRows";
export type { InboxWriteScope } from "@upstream-dispatch/features/inbox/write-scope";
export {
  inboxWriteScope,
  inWriteScope,
  sameWriteScope,
} from "@upstream-dispatch/features/inbox/write-scope";
export { inheritedPriorityWords } from "@upstream-dispatch/features/issue/issue-priority";
export { MARGIN_WIDTH_STEP } from "@upstream-dispatch/features/margin/margin-width";
export type { InboxFilterField } from "@upstream-dispatch/features/refs/page-routes";
export { INBOX_FILTER_FIELDS } from "@upstream-dispatch/features/refs/page-routes";
export type { InboxGroupBy, InboxShow, InboxSort } from "@upstream-dispatch/features/refs/routes";
export {
  buildDispatchReference,
  INBOX_GROUP_BYS,
  INBOX_PRIORITY_VALUES,
  INBOX_SHOWS,
  INBOX_SORTS,
  INBOX_TYPE_VALUES,
  INBOX_URGENCY_VALUES,
  itemRoute,
  NO_FILTER_VALUE,
} from "@upstream-dispatch/features/refs/routes";
export { EMPTY_CUT, WHOLE_TEXT } from "@upstream-dispatch/features/refs/task-comments";
export type { TextSource } from "@upstream-dispatch/features/refs/text-references";
export {
  askTextSource,
  textSourceKind,
  textSourceOf,
} from "@upstream-dispatch/features/refs/text-references";
export { takesText } from "@upstream-dispatch/features/shell/keymap";
export type { ThreadOrder } from "@upstream-dispatch/features/threads/thread-order";
export {
  THREAD_ORDER_LABELS,
  THREAD_ORDERS,
  useThreadOrder,
} from "@upstream-dispatch/features/threads/thread-order";
export { capSearchQuery } from "@upstream-dispatch/lib/page-address";
