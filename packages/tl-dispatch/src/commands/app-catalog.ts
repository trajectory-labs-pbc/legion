import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  AtSignIcon,
  CheckCheckIcon,
  ChevronsDownIcon,
  CornerDownLeftIcon,
  EyeIcon,
  FileTextIcon,
  FolderIcon,
  HashIcon,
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
  SendIcon,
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
      // Both keys open the same palette; a slash typed into a field stays a slash.
      {
        name: "search",
        label: "Search or run commands",
        keys: ["$mod+k", "/"],
        icon: SearchIcon,
        inEditable: true,
        // The palette does not list the key that opens it.
        hideFrom: ["palette"],
      },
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
    // The Inbox's cursor: one highlight for the pointer and the keys (LR3), and the row it opens.
    name: "inbox-cursor",
    parent: "inbox",
    scope: "inbox",
    commands: [
      { name: "next", label: "Next row", keys: ["j", "ArrowDown"], icon: ArrowDownIcon },
      { name: "previous", label: "Previous row", keys: ["k", "ArrowUp"], icon: ArrowUpIcon },
      { name: "open", label: "Open row", keys: ["Enter"], icon: PanelRightOpenIcon },
      { name: "close", label: "Close row", keys: ["Escape"], icon: XIcon },
      { name: "open-page", label: "Open issue", keys: ["o"], icon: SquareArrowOutUpRightIcon },
    ],
  },
  {
    // The ask open in the reading pane.
    name: "inbox-ask",
    parent: "inbox-cursor",
    scope: "inbox",
    commands: [
      {
        name: "answer",
        label: "Send answer",
        keys: ["$mod+Enter"],
        icon: SendIcon,
        inEditable: true,
      },
    ],
  },
  {
    // A list of records with a highlight and a peek: the project's issues and the priorities.
    name: "record-list",
    parent: "global",
    scope: "global",
    commands: [
      { name: "next", label: "Next row", keys: ["j", "ArrowDown"], icon: ArrowDownIcon },
      { name: "previous", label: "Previous row", keys: ["k", "ArrowUp"], icon: ArrowUpIcon },
      { name: "open", label: "Open row", keys: ["Enter", "o"], icon: CornerDownLeftIcon },
      // The key engine reads no Space, so the peek takes the palette until it does.
      { name: "peek", label: "Peek row", icon: PanelRightOpenIcon },
      { name: "close-peek", label: "Close peek", keys: ["Escape"], icon: XIcon },
    ],
  },
  {
    // The live conversation with an agent. Registered only by the conversation in front, in the
    // document scope, where no upstream page binds Enter.
    name: "conversation",
    parent: "global",
    scope: "document",
    commands: [
      { name: "send", label: "Send message", keys: ["Enter"], icon: SendIcon, inEditable: true },
    ],
  },
  {
    // The Agents list. Arrows, not J and K: upstream's Agents page binds those in this scope.
    name: "agents",
    parent: "global",
    scope: "agents",
    commands: [
      { name: "next", label: "Next agent", keys: ["ArrowDown"], icon: ArrowDownIcon },
      { name: "previous", label: "Previous agent", keys: ["ArrowUp"], icon: ArrowUpIcon },
      { name: "peek", label: "Peek agent", keys: ["p"], icon: PanelRightOpenIcon },
      { name: "open", label: "Open conversation", keys: ["o"], icon: ArrowUpRightIcon },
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
    // The record in view, on its page or in a peek: its key at the top of its properties (IV4).
    // The engine matches a symbol as typed, so `$mod+Shift+,` is written as the `<` it types.
    name: "record",
    parent: "global",
    scope: "global",
    commands: [
      { name: "copy-link", label: "Copy link", keys: ["$mod+<"], icon: LinkIcon },
      { name: "copy-id", label: "Copy ID", keys: ["$mod+."], icon: HashIcon },
      // Upstream's copy of the `dispatch://` reference, which agents read.
      { name: "copy-reference", label: "Copy reference", icon: AtSignIcon },
    ],
  },
] as const satisfies readonly CommandContext[];

export type CommandId = CommandIdOf<typeof APP_CONTEXTS>;

/** Loading this module checks the whole catalog, so a clash fails every test that imports it. */
export const appCatalog = createCatalog(APP_CONTEXTS);
