/** The parts of an issue that `t` and a letter open, under the letters upstream gives its tabs and
 *  the views of its outline page. */
export const ISSUE_PARTS = [
  { key: "w", label: "Overview", name: "dashboard" },
  { key: "h", label: "Sub-issues", name: "children" },
  { key: "s", label: "Spec", name: "spec" },
  { key: "d", label: "Decisions", name: "decisions" },
  { key: "e", label: "Tasks", name: "steps" },
  { key: "k", label: "Checks", name: "verification" },
  { key: "p", label: "Plan", name: "plan" },
  { key: "c", label: "Conversation", name: "conversation" },
  { key: "t", label: "Threads", name: "threads" },
  { key: "v", label: "All activity", name: "activity" },
  { key: "a", label: "Files", name: "artifacts" },
  { key: "o", label: "People", name: "collaborators" },
] as const;

export type IssuePartName = (typeof ISSUE_PARTS)[number]["name"];
