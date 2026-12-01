import {
  ArrowDownIcon,
  ArrowUpIcon,
  AtSignIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronsDownIcon,
  CopyIcon,
  CornerDownLeftIcon,
  EyeIcon,
  FileTextIcon,
  FolderIcon,
  IdCardIcon,
  KeyboardIcon,
  KeyRoundIcon,
  LinkIcon,
  LogOutIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelRightOpenIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SquareArrowOutUpRightIcon,
  XIcon,
} from "lucide-react";
import { navCommandDefinitions } from "./destinations";
import { COMMAND_GROUPS } from "./groups";
import { type CommandContext, type CommandIdOf, createCatalog } from "./schema";

/**
 * Every command of the app, declared once. The global context holds every key upstream's shell
 * binds, and the frame's own: `[` for the sidebar and a `G` chord for each page upstream gives
 * none. The keys run as upstream's do, except that an open overlay of this app stops them unless
 * it lets them through. Page contexts join as their pages are rebuilt, each in its page's scope.
 */
export const APP_CONTEXTS = [
  {
    name: "global",
    parent: null,
    scope: "global",
    commands: [
      {
        name: "search",
        label: "Search or run commands",
        keys: ["$mod+k"],
        icon: SearchIcon,
        inEditable: true,
        // The palette does not list the key that opens it.
        hideFrom: ["palette"],
      },
      // The page's search box where it has one, else the palette; a slash typed into a field
      // stays a slash.
      { name: "search-only", label: "Search", keys: ["/"], hideFrom: ["palette"] },
      {
        name: "help",
        label: "Show keyboard shortcuts",
        keys: ["?"],
        icon: KeyboardIcon,
        group: COMMAND_GROUPS.help,
        overlays: "under-all",
      },
      { name: "create", label: "Create issue", keys: ["c"], icon: PlusIcon },
      ...navCommandDefinitions(),
      {
        name: "go-documents",
        label: "Go to Documents",
        keys: ["g d"],
        icon: FileTextIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "go-project",
        label: "Go to project…",
        keys: ["g p"],
        icon: FolderIcon,
        group: COMMAND_GROUPS.navigation,
        hideFrom: ["palette"],
      },
      {
        name: "go-answered",
        label: "Open Answered by you",
        icon: CheckCheckIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        // Always open: `n` starts chords, so a shut chord's second press would start one.
        name: "go-machine-logins",
        label: "Go to Machine logins",
        keys: ["g n"],
        icon: KeyRoundIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "inbox-drawer",
        label: "Peek inbox",
        keys: ["i"],
        icon: EyeIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-sidebar",
        label: "Toggle sidebar",
        keys: ["Shift+S", "["],
        icon: PanelLeftIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-margin",
        label: "Toggle margin",
        keys: ["Shift+M"],
        icon: PanelRightIcon,
        group: COMMAND_GROUPS.layout,
      },
      { name: "sign-out", label: "Sign out", icon: LogOutIcon },
    ],
  },
  {
    // The Inbox's list, which its `List` registers.
    name: "inbox",
    parent: "global",
    scope: "inbox",
    commands: [
      {
        name: "show-more",
        label: "Show more rows",
        keys: ["Shift+ArrowRight"],
        icon: ChevronsDownIcon,
        group: COMMAND_GROUPS.list,
      },
    ],
  },
  {
    // The ask open in the reading pane.
    name: "inbox-ask",
    parent: "inbox",
    scope: "inbox",
    commands: [
      {
        name: "answer",
        label: "Send answer",
        keys: ["$mod+Enter"],
        icon: ArrowUpIcon,
        inEditable: true,
      },
    ],
  },
  {
    // A list of records with a highlight and a peek: the Inbox, the project's issues, the
    // priorities and the agents. Enter opens the row: its page, or the Inbox's reading pane.
    name: "record-list",
    parent: "global",
    scope: "global",
    commands: [
      { name: "next", label: "Next row", keys: ["j", "ArrowDown"], icon: ArrowDownIcon },
      { name: "previous", label: "Previous row", keys: ["k", "ArrowUp"], icon: ArrowUpIcon },
      { name: "open", label: "Open row", keys: ["Enter"], icon: CornerDownLeftIcon },
      { name: "open-page", label: "Open page", keys: ["o"], icon: SquareArrowOutUpRightIcon },
      // The key engine reads no Space, so the peek takes the palette until it does.
      { name: "peek", label: "Peek row", icon: PanelRightOpenIcon },
      { name: "close-peek", label: "Close peek", keys: ["Escape"], icon: XIcon },
      // A list that selects (LR5); Escape, above, clears the selection first.
      { name: "select", label: "Select row", keys: ["x"] },
      { name: "extend-down", label: "Select next row too", keys: ["Shift+ArrowDown"] },
      { name: "extend-up", label: "Select previous row too", keys: ["Shift+ArrowUp"] },
      { name: "select-all", label: "Select all", keys: ["$mod+a"] },
    ],
  },
  {
    // The Agents list's own, in its page's scope: its Filter menu, which Linear opens with F. Its
    // icon is drawn by the menu's button alone: the catalog loads with the entry, which has no
    // room for one more icon.
    name: "agents",
    parent: "global",
    scope: "agents",
    commands: [{ name: "filter", label: "Filter", keys: ["f"], group: COMMAND_GROUPS.list }],
  },
  {
    // The Agents list's broadcast composer, while a selection holds it open: Ctrl/Cmd+Enter sends,
    // as an answer box's does, since Enter starts a new line of the message.
    name: "broadcast",
    parent: "global",
    scope: "agents",
    commands: [
      {
        name: "send",
        label: "Send broadcast",
        keys: ["$mod+Enter"],
        icon: ArrowUpIcon,
        inEditable: true,
      },
    ],
  },
  {
    // The live conversation with an agent. Registered only by the conversation in front, in the
    // document scope, where no upstream page binds Enter.
    name: "conversation",
    parent: "global",
    scope: "document",
    commands: [
      { name: "send", label: "Send message", keys: ["Enter"], icon: ArrowUpIcon, inEditable: true },
      // Back to the newest turn, while the reader has scrolled up.
      {
        name: "jump-to-latest",
        label: "Jump to latest",
        keys: ["$mod+ArrowDown"],
        icon: ArrowDownIcon,
      },
    ],
  },
  {
    // An ask's Decline to answer dialog, while it is open: Ctrl/Cmd+Enter declines, as upstream's.
    name: "ask-decline",
    parent: "global",
    scope: "dialog",
    commands: [
      { name: "send", label: "Decline to answer", keys: ["$mod+Enter"], inEditable: true },
    ],
  },
  {
    // A document's open asks, which share one Send answer: it answers the ask that last took focus.
    name: "document-ask",
    parent: "global",
    scope: "document",
    commands: [
      {
        name: "answer",
        label: "Send answer",
        keys: ["$mod+Enter"],
        icon: ArrowUpIcon,
        inEditable: true,
      },
    ],
  },
  {
    // A document's read view.
    name: "document-read",
    parent: "global",
    scope: "document",
    commands: [{ name: "edit", label: "Edit document", keys: ["e"], icon: PencilIcon }],
  },
  {
    // A document's margin: its open asks, walked in the document's order. An issue's page keeps
    // `j` and `k` for its outline, so there the margin's button walks them.
    name: "margin",
    parent: "global",
    scope: "document",
    commands: [
      { name: "next-ask", label: "Next ask needing you", keys: ["j"], icon: ArrowDownIcon },
      {
        name: "previous-ask",
        label: "Previous ask needing you",
        keys: ["k"],
        icon: ArrowUpIcon,
      },
    ],
  },
  {
    // The thread selected in a document's margin: `r` resolves it, or reopens it once resolved.
    name: "margin-thread",
    parent: "global",
    scope: "document",
    commands: [{ name: "resolve", label: "Resolve thread", keys: ["r"], icon: CheckIcon }],
  },
  {
    // The record in view, on its page or in a peek: the copy set upstream offers for its kind, in
    // the bar (IV4, RF4). Each copy keeps upstream's key beside Linear's (KB5). The engine matches
    // a symbol as typed, so `$mod+Shift+,` is written as the `<` it types.
    name: "record",
    parent: "global",
    scope: "global",
    commands: [
      { name: "copy-link", label: "Copy link", keys: ["$mod+<"], icon: LinkIcon },
      { name: "copy-id", label: "Copy ID", keys: ["$mod+.", "Shift+Y"], icon: IdCardIcon },
      // Upstream's copy of the `dispatch://` reference, which agents read.
      { name: "copy-reference", label: "Copy reference", keys: ["y"], icon: AtSignIcon },
      // Upstream's copy of an agent session's title.
      { name: "copy-title", label: "Copy title", icon: CopyIcon },
    ],
  },
] as const satisfies readonly CommandContext[];

export type CommandId = CommandIdOf<typeof APP_CONTEXTS>;

/** Loading this module checks the whole catalog, so a clash fails every test that imports it. */
export const appCatalog = createCatalog(APP_CONTEXTS);
