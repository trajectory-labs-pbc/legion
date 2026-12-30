import { ISSUE_PARTS } from "@/navigation/issue-parts";
import { navCommandDefinitions } from "./destinations";
import { COMMAND_GROUPS } from "./groups";
import {
  AnsweredIcon,
  ClearFiltersIcon,
  CopyKeyIcon,
  CopyReferenceIcon,
  CreateIcon,
  DismissIcon,
  DisplayIcon,
  DocumentsIcon,
  FilterIcon,
  FlagsIcon,
  MachineLoginsIcon,
  MarginIcon,
  MarkAllReadIcon,
  MarkReadIcon,
  NextRowIcon,
  OpenRowIcon,
  PeekInboxIcon,
  PinnedIcon,
  PreviousRowIcon,
  ProjectIcon,
  SearchIcon,
  ShortcutsIcon,
  ShowMoreIcon,
  SidebarIcon,
  SignOutIcon,
  SnoozeIcon,
  UnsnoozeIcon,
} from "./icons";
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
        icon: ShortcutsIcon,
        group: COMMAND_GROUPS.help,
        overlays: "under-all",
      },
      {
        name: "create",
        label: "Create issue",
        effect: "moves the reader",
        keys: ["c"],
        icon: CreateIcon,
      },
      ...navCommandDefinitions(),
      {
        name: "go-documents",
        label: "Go to Documents",
        effect: "moves the reader",
        keys: ["g d"],
        icon: DocumentsIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "go-project",
        label: "Go to project…",
        effect: "moves the reader",
        keys: ["g p"],
        icon: ProjectIcon,
        group: COMMAND_GROUPS.navigation,
        hideFrom: ["palette"],
      },
      {
        name: "go-answered",
        label: "Open Done",
        effect: "moves the reader",
        icon: AnsweredIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        // Always open: `n` starts chords, so a shut chord's second press would start one.
        name: "go-machine-logins",
        label: "Go to Machine logins",
        effect: "moves the reader",
        keys: ["g n"],
        icon: MachineLoginsIcon,
        group: COMMAND_GROUPS.navigation,
      },
      {
        name: "inbox-drawer",
        label: "Peek inbox",
        effect: "moves the reader",
        keys: ["i"],
        icon: PeekInboxIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-sidebar",
        label: "Toggle sidebar",
        effect: "moves nothing",
        keys: ["Shift+S", "["],
        icon: SidebarIcon,
        group: COMMAND_GROUPS.layout,
      },
      {
        name: "toggle-margin",
        label: "Toggle margin",
        effect: "moves nothing",
        keys: ["Shift+M"],
        icon: MarginIcon,
        group: COMMAND_GROUPS.layout,
      },
      { name: "sign-out", label: "Sign out", effect: "moves the reader", icon: SignOutIcon },
      // Opens the dialog that lists every flag of the fork's app (R16).
      {
        name: "flags",
        label: "Flags",
        effect: "moves the reader",
        icon: FlagsIcon,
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
    // The status corner's toasts, which their host registers on every page.
    name: "toasts",
    parent: "global",
    scope: "global",
    commands: [
      // The one action of the newest toast that has one, whatever its label.
      {
        name: "press-action",
        label: "Press toast action",
        // Retry and Undo redraw in place.
        effect: "moves nothing",
        keys: ["Shift+Z"],
        hideFrom: ["palette"],
      },
    ],
  },
  {
    // The new issue page's commands, under upstream's keys for the same acts.
    name: "issue",
    parent: "global",
    scope: "issue",
    commands: [
      {
        name: "status",
        label: "Change status",
        effect: "moves the reader",
        keys: ["s"],
        group: COMMAND_GROUPS.issue,
      },
      {
        name: "priority",
        label: "Change priority",
        effect: "moves the reader",
        keys: ["p"],
        group: COMMAND_GROUPS.issue,
      },
      ...(["0", "1", "2", "3"] as const).map((level) => ({
        name: `set-p${level}` as const,
        label: `Set priority P${level}`,
        effect: "moves nothing" as const,
        keys: [level],
        group: COMMAND_GROUPS.issue,
      })),
      {
        name: "labels",
        label: "Edit labels",
        effect: "moves the reader",
        keys: ["l"],
        group: COMMAND_GROUPS.issue,
      },
      {
        name: "edit-title",
        label: "Edit title",
        effect: "moves the reader",
        keys: ["e"],
        group: COMMAND_GROUPS.issue,
      },
      {
        name: "pin",
        label: "Pin issue",
        effect: "moves nothing",
        keys: ["Shift+P"],
        icon: PinnedIcon,
        group: COMMAND_GROUPS.issue,
      },
      // Too costly for one key, so only the palette offers them.
      {
        name: "close",
        label: "Close issue",
        effect: "moves nothing",
        group: COMMAND_GROUPS.issue,
      },
      {
        name: "reopen",
        label: "Reopen issue",
        effect: "moves nothing",
        group: COMMAND_GROUPS.issue,
      },
      ...ISSUE_PARTS.map(({ name, label, key }) => ({
        name: `open-${name}` as const,
        label: `Go to ${label}`,
        effect: "moves the reader" as const,
        keys: [`t ${key}`],
        group: COMMAND_GROUPS.issue,
      })),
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
        icon: NextRowIcon,
        hideFrom: ["palette"],
        group: COMMAND_GROUPS.list,
      },
      {
        name: "previous-row",
        label: "Previous row",
        effect: "moves the reader",
        keys: ["k"],
        icon: PreviousRowIcon,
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
        icon: OpenRowIcon,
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
        icon: ShowMoreIcon,
        group: COMMAND_GROUPS.list,
      },
    ],
  },
  {
    // The row in hand's keys, which the Inbox registers: the focused row, else the pane's.
    name: "inbox-row",
    parent: "global",
    scope: "inbox",
    commands: [
      {
        name: "copy-ref",
        label: "Copy reference",
        // `y` on a focused ask with no pane beside the list also opens it.
        effect: "moves the reader",
        // Shift and comma type "<", the character the engine matches (`typed-key.ts`), so the
        // press of $mod+Shift+, is $mod+<.
        keys: ["y", "$mod+<"],
        icon: CopyReferenceIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "copy-key",
        label: "Copy issue key",
        effect: "moves nothing",
        keys: ["Shift+Y", "$mod+."],
        icon: CopyKeyIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "dismiss",
        label: "Dismiss",
        // The row leaves the list, and the selection moves on.
        effect: "moves the reader",
        keys: ["e", "Backspace"],
        icon: DismissIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "mark-read",
        label: "Mark read",
        effect: "moves nothing",
        keys: ["u"],
        icon: MarkReadIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "unsnooze",
        label: "Un-snooze",
        effect: "moves nothing",
        keys: ["Shift+H"],
        icon: UnsnoozeIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "snooze",
        label: "Snooze",
        // The focus moves to the Snooze of the pane's head.
        effect: "moves the reader",
        keys: ["h"],
        icon: SnoozeIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "reply",
        label: "Reply to thread",
        effect: "moves the reader",
        keys: ["r"],
        group: COMMAND_GROUPS.list,
      },
      // The pane's scroller, scrolled from the list. In the pane the browser's own keys scroll it.
      ...(
        [
          ["scroll-pane-down", "Scroll pane down", "Space"],
          ["scroll-pane-up", "Scroll pane up", "Shift+Space"],
          ["scroll-pane-to-start", "Scroll to pane start", "g g"],
          ["scroll-pane-to-end", "Scroll to pane end", "Shift+G"],
        ] as const
      ).map(([name, label, key]) => ({
        name,
        label,
        effect: "moves the reader" as const,
        keys: [key],
        hideFrom: ["palette"] as const,
        group: COMMAND_GROUPS.list,
      })),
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
        icon: FilterIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "display",
        label: "Display",
        effect: "moves the reader",
        keys: ["Shift+V"],
        icon: DisplayIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "mark-all-read",
        label: "Mark all read",
        effect: "moves nothing",
        keys: ["Alt+U"],
        icon: MarkAllReadIcon,
        group: COMMAND_GROUPS.list,
      },
      {
        name: "clear-filters",
        label: "Clear filters",
        // Back on the reader's own list, another person's rows go, and the chips with them.
        effect: "moves the reader",
        keys: ["Alt+Shift+F"],
        icon: ClearFiltersIcon,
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
