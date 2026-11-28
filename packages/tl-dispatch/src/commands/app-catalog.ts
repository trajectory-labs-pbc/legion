import {
  ArrowDownIcon,
  ArrowUpIcon,
  ArrowUpRightIcon,
  CheckCheckIcon,
  EyeIcon,
  FileTextIcon,
  FolderIcon,
  KeyboardIcon,
  KeyRoundIcon,
  LogOutIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelRightOpenIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  SparklesIcon,
  Undo2Icon,
} from "lucide-react";
import { navCommandDefinitions } from "./destinations";
import { COMMAND_GROUPS } from "./groups";
import { type CommandContext, type CommandIdOf, createCatalog } from "./schema";

/**
 * Every command of the app, declared once. The global context holds every key upstream's shell
 * binds, and the frame's own: `[` for the sidebar and a `G` chord for each page upstream gives
 * none. The keys run as upstream's do, except that an open overlay of this app stops them unless
 * it lets them through. Page contexts join as their pages are rebuilt.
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
      // Until the Inbox's last pull request: each shows only while it applies (R16). A label
      // has four words at most, so R16's "Leave the new Inbox preview" drops "new".
      {
        name: "preview-inbox",
        label: "Preview the new Inbox",
        icon: SparklesIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "leave-inbox-preview",
        label: "Leave the Inbox preview",
        icon: Undo2Icon,
        group: COMMAND_GROUPS.layout,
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
      { name: "peek", label: "Peek agent", keys: ["Space"], icon: PanelRightOpenIcon },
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
] as const satisfies readonly CommandContext[];

export type CommandId = CommandIdOf<typeof APP_CONTEXTS>;

/** Loading this module checks the whole catalog, so a clash fails every test that imports it. */
export const appCatalog = createCatalog(APP_CONTEXTS);
