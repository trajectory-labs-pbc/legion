import type { KeymapScope } from "@/upstream/keys";

/** Our labels for upstream's bindings, by `scope:id`, where theirs do not fit the sheet. */
export type UpstreamLabels = Readonly<
  Partial<Record<`${KeymapScope}:${string}`, { upstream: string; label: string }>>
>;

/**
 * The sheet's labels for upstream's bindings whose own do not fit it (a verb and its object, four
 * words at most), by `scope:id`, each beside upstream's label as its source writes it, so a test
 * notices when upstream's changes.
 */
export const UPSTREAM_LABELS: UpstreamLabels = {
  "agent-live:agent-move-left": {
    upstream: "Move active agent to the {PANE_LABELS.left.toLowerCase()}",
    label: "Move agent left",
  },
  "agent-live:agent-move-right": {
    upstream: "Move active agent to the {PANE_LABELS.right.toLowerCase()}",
    label: "Move agent right",
  },
  "agent-live:agent-open-side": {
    upstream: "Open selected agent to the side",
    label: "Open agent beside",
  },
  "agents:back": {
    upstream: "Close the issue picker, or go back to the agent row",
    label: "Go back",
  },
  "agents:issue-picker": { upstream: "Pick an issue for the message", label: "Pick an issue" },
  "agents:pin": { upstream: "Pin or unpin the focused agent", label: "Pin or unpin agent" },
  "agents:select": { upstream: "Select or deselect the focused agent", label: "Toggle selection" },
  "architecture:arrows": {
    upstream: "Next / previous component while one is focused",
    label: "Next / previous component",
  },
  "architecture:back": { upstream: "Back to the component row, then out", label: "Go back" },
  "architecture:descend": {
    upstream: "Into the focused component's children",
    label: "Open component children",
  },
  "architecture:open": {
    upstream: "Open the focused component: its children, else its details",
    label: "Open the focused component",
  },
  "ask:answer": { upstream: "Put the cursor in the answer box", label: "Focus answer box" },
  "ask:original": {
    upstream: "Show or hide the original wording",
    label: "Toggle original wording",
  },
  "ask:send": {
    upstream: "Send the answer, or the question back",
    label: "Send answer or question",
  },
  "board:arrows-horizontal": {
    upstream: "Next / previous column while one is focused",
    label: "Next / previous column",
  },
  "board:arrows-vertical": {
    upstream: "Next / previous card while one is focused",
    label: "Next / previous card",
  },
  "board:back": { upstream: "Back to the card, then out", label: "Go back" },
  "board:copy-key": { upstream: "Copy the card's issue key", label: "Copy issue key" },
  "board:copy-ref": { upstream: "Copy the card's issue reference", label: "Copy issue reference" },
  "board:move-next": { upstream: "Move card to the next status", label: "Move card forward" },
  "board:move-previous": { upstream: "Move card to the previous status", label: "Move card back" },
  "board:open-enter": { upstream: "Open the focused card's issue", label: "Open issue" },
  "dialog:agent-open-side": {
    upstream: "Open selected agent to the side",
    label: "Open agent beside",
  },
  "document:open-link": { upstream: "Open the link at the caret", label: "Open link at caret" },
  "document:define-selected-ask-words": {
    upstream: "Define selected words of an ask",
    label: "Define selected words",
  },
  "inbox:agree": {
    upstream: "Agree with the {acted} row's answer, or take the mark off",
    label: "Agree with answer",
  },
  "inbox:arrows": {
    upstream: "Next / previous row while {arrowsWhen}",
    label: "Next / previous row",
  },
  "inbox:back": { upstream: "Back to the row, then clear the focused row", label: "Go back" },
  "inbox:back-from-bulk": {
    upstream: "Back to the list from the bulk snooze picker",
    label: "Close snooze picker",
  },
  "inbox:change-answer": { upstream: "Change the {acted} row's answer", label: "Change answer" },
  "inbox:compose": { upstream: "Write a message to one or more agents", label: "Message agents" },
  "inbox:copy-ref": { upstream: "Copy the {acted} row's reference", label: "Copy row reference" },
  "inbox:define-selected-ask-words": {
    upstream: "Define selected words of an ask",
    label: "Define selected words",
  },
  "inbox:leave-search": { upstream: "Back to the list from the search box", label: "Leave search" },
  "inbox:next-in-range": {
    upstream: "Next row, taking the range to it",
    label: "Extend range down",
  },
  "inbox:open": { upstream: "Open the row's issue, document or thread", label: "Open row" },
  "inbox:open-link": { upstream: "Open the link at the caret", label: "Open link at caret" },
  "inbox:open-option": {
    upstream: "Pick an option of the {acted} ask",
    label: "Pick an option",
  },
  "inbox:previous-in-range": {
    upstream: "Previous row, taking the range to it",
    label: "Extend range up",
  },
  "inbox:read-pane": {
    upstream: "Move the focus into the reading pane",
    label: "Focus reading pane",
  },
  "inbox:reply": {
    upstream: "Put the cursor in the thread's reply box",
    label: "Focus reply box",
  },
  "inbox:scroll-down": { upstream: "Scroll the reading pane down", label: "Scroll pane down" },
  "inbox:scroll-end": {
    upstream: "Scroll to the end of the reading pane",
    label: "Scroll to pane end",
  },
  "inbox:scroll-top": {
    upstream: "Scroll to the start of the reading pane",
    label: "Scroll to pane start",
  },
  "inbox:scroll-up": { upstream: "Scroll the reading pane up", label: "Scroll pane up" },
  "inbox:search": { upstream: "Search asks", label: "Filter this list" },
  "inbox:select": { upstream: "Select or deselect the {acted} row", label: "Toggle selection" },
  "inbox:select-range": {
    upstream:
      "Select or deselect the rows from the last one marked or unmarked without Shift to the {acted} row",
    label: "Toggle range selection",
  },
  "inbox:snooze": {
    upstream: "Snooze the focused ask, or every selected ask",
    label: "Snooze ask or selection",
  },
  "issue:approve": { upstream: "Approve the focused approval request", label: "Approve request" },
  "issue:back": { upstream: "Back out of the focused header control", label: "Go back" },
  "issue:define-selected-ask-words": {
    upstream: "Define selected words of an ask",
    label: "Define selected words",
  },
  "issue:pin": { upstream: "Pin or unpin the issue", label: "Pin or unpin issue" },
  "issue:request-changes": {
    upstream: "Request changes on the focused approval request",
    label: "Request changes",
  },
  "issue:tree-children": { upstream: "Move to the issue's children", label: "Go to children" },
  "issue:tree-cycle": {
    upstream: "Cycle how much of the tree is drawn",
    label: "Cycle tree detail",
  },
  "issue:tree-decision": {
    upstream: "Move into the decision behind the focused row",
    label: "Open row's decision",
  },
  "issue:tree-first": { upstream: "Move to the first row", label: "Go to first row" },
  "issue:tree-fold": {
    upstream: "Fold the focused row, or move to its parent",
    label: "Fold or leave row",
  },
  "issue:tree-last": { upstream: "Move to the last row", label: "Go to last row" },
  "issue:tree-leave": {
    upstream: "Leave the control, then the tree",
    label: "Leave control or tree",
  },
  "issue:tree-next": { upstream: "Move to the next row", label: "Next row" },
  "issue:tree-pin": { upstream: "Keep the focused row's body open", label: "Keep row open" },
  "issue:tree-previous": { upstream: "Move to the previous row", label: "Previous row" },
  "issue:tree-question": {
    upstream: "Move to the next open question",
    label: "Next open question",
  },
  "issue:tree-reply": {
    upstream: "{CONTROL_LABELS.reply} to the focused row",
    label: "Reply to row",
  },
  "issue:tree-unfold": {
    upstream: "Unfold the focused row, or move into it",
    label: "Unfold or enter row",
  },
  "issue:tree-zoom-in": { upstream: "Zoom into the focused row", label: "Zoom into row" },
  "issue:tree-zoom-out": { upstream: "Zoom back out one level", label: "Zoom out" },
  "project:list-open-enter": { upstream: "Open the focused issue", label: "Open issue" },
  "project:list-select": {
    upstream: "Select or deselect the focused issue",
    label: "Toggle selection",
  },
};
