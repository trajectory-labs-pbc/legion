import {
  ArrowRightIcon,
  CheckCheckIcon,
  ChevronDownIcon,
  ChevronsDownIcon,
  ChevronUpIcon,
  EyeIcon,
  FileTextIcon,
  FlagIcon,
  FolderIcon,
  FunnelXIcon,
  KeyboardIcon,
  KeyRoundIcon,
  ListFilterIcon,
  LogOutIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PlusIcon,
  SearchIcon,
  SlidersHorizontalIcon,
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
        effect: "moves the reader",
        keys: ["$mod+k"],
        icon: SearchIcon,
        inEditable: true,
        // The palette does not list the key that opens it.
        hideFrom: ["palette"],
      },
      // The page's search box where it has one, else the palette (R9), under upstream's label; a
      // slash typed into a field stays a slash.
      {
        name: "search-list",
        label: "Search",
        effect: "moves the reader",
        keys: ["/"],
        icon: SearchIcon,
        hideFrom: ["palette"],
      },
      {
        name: "help",
        label: "Show keyboard shortcuts",
        effect: "moves the reader",
        keys: ["?"],
        icon: KeyboardIcon,
        group: COMMAND_GROUPS.help,
        overlays: "under-all",
      },
      {
        name: "create",
        label: "Create issue",
        effect: "moves the reader",
        keys: ["c"],
        icon: PlusIcon,
      },
      ...navCommandDefinitions(),
      {
        name: "go-documents",
        label: "Go to Documents",
        effect: "moves the reader",
        keys: ["g d"],
        icon: FileTextIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "go-project",
        label: "Go to project…",
        effect: "moves the reader",
        keys: ["g p"],
        icon: FolderIcon,
        group: COMMAND_GROUPS.navigation,
        hideFrom: ["palette"],
      },
      {
        name: "go-answered",
        label: "Open Answered by you",
        effect: "moves the reader",
        icon: CheckCheckIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        // Always open: `n` starts chords, so a shut chord's second press would start one.
        name: "go-machine-logins",
        label: "Go to Machine logins",
        effect: "moves the reader",
        keys: ["g n"],
        icon: KeyRoundIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "inbox-drawer",
        label: "Peek inbox",
        effect: "moves the reader",
        keys: ["i"],
        icon: EyeIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-sidebar",
        label: "Toggle sidebar",
        effect: "moves nothing",
        keys: ["Shift+S", "["],
        icon: PanelLeftIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-margin",
        label: "Toggle margin",
        effect: "moves nothing",
        keys: ["Shift+M"],
        icon: PanelRightIcon,
        group: COMMAND_GROUPS.layout,
      },
      { name: "sign-out", label: "Sign out", effect: "moves the reader", icon: LogOutIcon },
      // Opens the dialog that lists every flag of the fork's app (R16).
      {
        name: "flags",
        label: "Flags",
        effect: "moves the reader",
        icon: FlagIcon,
        group: COMMAND_GROUPS.layout,
      },
    ],
  },
  {
    // A list's search box, which `SearchBox` registers: one on a page at most.
    name: "search-box",
    parent: "global",
    scope: "global",
    commands: [
      // What `/` runs while a box is mounted (R9).
      {
        name: "focus-search",
        label: "Search",
        effect: "moves the reader",
        hideFrom: ["palette", "sheet"],
      },
      {
        name: "leave-search",
        label: "Clear or leave search",
        effect: "moves the reader",
        keys: ["Escape"],
        inEditable: true,
        hideFrom: ["palette", "sheet"],
      },
    ],
  },
  {
    // The new Inbox's commands, which its `List` registers; upstream's Inbox keeps its own.
    name: "inbox",
    parent: "global",
    scope: "inbox",
    commands: [
      // Upstream's list keys, at upstream's meanings. Moving is what a key is for, so the palette
      // lists none of the moves.
      {
        name: "next-row",
        label: "Next row",
        effect: "moves the reader",
        keys: ["j"],
        icon: ChevronDownIcon,
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "previous-row",
        label: "Previous row",
        effect: "moves the reader",
        keys: ["k"],
        icon: ChevronUpIcon,
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "next-row-arrow",
        label: "Move down the list",
        effect: "moves the reader",
        keys: ["ArrowDown"],
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "previous-row-arrow",
        label: "Move up the list",
        effect: "moves the reader",
        keys: ["ArrowUp"],
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "open-row",
        label: "Open the row's page",
        effect: "moves the reader",
        keys: ["o"],
        icon: ArrowRightIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "read-pane",
        label: "Focus the reading pane",
        effect: "moves the reader",
        keys: ["l"],
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "back-to-row",
        label: "Back to the row",
        effect: "moves the reader",
        keys: ["Escape"],
        hideFrom: ["palette"],
        inEditable: true,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "show-more",
        label: "Show more rows",
        effect: "moves nothing",
        keys: ["Shift+ArrowRight"],
        icon: ChevronsDownIcon,
        group: COMMAND_GROUPS.list,
      },
    ],
  },
  {
    // The Inbox header's controls, which the header registers, so they work on an empty list too.
    name: "inbox-bar",
    parent: "global",
    scope: "inbox",
    commands: [
      // The one Filter picker (R10, LR9).
      {
        name: "filter",
        label: "Filter",
        effect: "moves the reader",
        keys: ["f"],
        icon: ListFilterIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "display",
        label: "Display",
        effect: "moves the reader",
        keys: ["Shift+V"],
        icon: SlidersHorizontalIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "mark-all-read",
        label: "Mark all read",
        effect: "moves nothing",
        keys: ["Alt+U"],
        icon: CheckCheckIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "clear-filters",
        label: "Clear filters",
        // Back on the reader's own list, another person's rows go, and the chips with them.
        effect: "moves the reader",
        keys: ["Alt+Shift+F"],
        icon: FunnelXIcon,
        group: COMMAND_GROUPS.list,
      },
    ],
  },
  {
    // The line between the Inbox's list and its pane, which `ReadingSplit` registers: the
    // keys move it while it has the focus, as upstream's divider's do, and as there no list
    // names them, since they mean the page's own keys elsewhere.
    name: "split-view",
    parent: "global",
    scope: "inbox",
    commands: [
      {
        name: "widen-pane",
        label: "Widen the reading pane",
        effect: "moves nothing",
        keys: ["ArrowLeft"],
        hideFrom: ["palette", "sheet"],
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "narrow-pane",
        label: "Narrow the reading pane",
        effect: "moves nothing",
        keys: ["ArrowRight"],
        hideFrom: ["palette", "sheet"],
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "reset-pane",
        label: "Reset the pane's width",
        effect: "moves nothing",
        keys: ["Enter"],
        hideFrom: ["palette", "sheet"],
        group: COMMAND_GROUPS.layout,
      },
    ],
  },
] as const satisfies readonly CommandContext[];

export type CommandId = CommandIdOf<typeof APP_CONTEXTS>;

/** Loading this module checks the whole catalog, so a clash fails every test that imports it. */
export const appCatalog = createCatalog(APP_CONTEXTS);
