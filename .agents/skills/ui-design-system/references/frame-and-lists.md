# The frame and lists

Linear publishes no pixel sizes for its app; a size here is this app's choice, and a Linear size is a screenshot estimate.

## The frame (FR)

**FR1** The sidebar is 240 px wide, at the left. Each row is one line, `h-nav-row` high: a 16 px icon, the label, and at the right a count. No row carries a sentence; a description goes in the row's tooltip, with the row's key. Linear: the sidebar. Pages: the shell. Check: reviewer.

**FR2** The frame is an inverted L: the sidebar and the window behind the content panel share `bg-background`, a step darker than the panel in light. The panel is `bg-card`, inset 8 px from the window's top, right and bottom, with `rounded-lg`, a 1 px `border-border` edge and no shadow. Linear: inverted L. Check: `app-shell.test.tsx`; reviewer, on both themes' screenshots.

**FR3** The content panel's header (`ViewHeader`) is one row, `h-bar` high, with a 1 px `border-border` line under it. Left: the page's title (its `h1`: `SurfaceTitle size="group"`), the row count in `muted-foreground`, then the view tabs. Right: Display. Linear: the view header. Pages: every list page. Check: reviewer.

**FR17** A page adds a create button to its view header (FR3) only when the sidebar's create does not make its record. A list page has no second, larger title. Pages: every list page. Check: reviewer.

**FR18** Only the content panel scrolls. The frame, the sidebar and the header stay. Each column has one scroll container, with an unbroken `min-h-0` chain to it. Linear: the app frame. Pages: every rebuilt page. Check: INB-23, around upstream's Inbox at 1280 px; reviewer.

**FR4** Nothing shown on the page scrolls sideways at 390, 768 or 1440 px, except a table, a board or a code block wider than its column, inside its own box, and a field's own value, inside the field. Pages: every rebuilt page. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**FR19** No box cuts any part of text or a control at its left or right side, except: cut text ending in an ellipsis; a field's own value or placeholder; what a table's, board's or code block's box scrolls to; `sr-only` text or a control, for screen readers alone or until focused. Pages: every rebuilt page. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**FR20** Upstream's views (FR21) keep their own layout, their sideways scrolls included, until the fork rebuilds them; FR4, FR18 and FR19 hold the fork's layout around them. Check: reviewer.

**FR21** An upstream view is: each upstream page a route draws whole, in the content panel or in the issue frame; each upstream dialog or overlay the app mounts as written; and what draws in a `data-upstream-view` mark with no nearer `data-fork-view` mark, but not the classes the fork passes in. Check: reviewer.

**FR5** `Shift+S` hides and shows the sidebar, and `[` does the same as a second key on the same command. While the sidebar is hidden, the content panel fills the window, inset 8 px on all four sides, and no rail stays. Linear: `[` collapses the sidebar. Pages: the shell. Check: `app-shell.test.tsx`.

**FR22** While the sidebar is hidden, a 44 px row at the panel's top holds only Show sidebar, at the left, with FR3's line under it. A fold from inside the sidebar moves the focus to Show sidebar, and an unfold from Show sidebar moves it to Hide sidebar; a focus in the page stays. Pages: the shell. Check: `app-shell.test.tsx`.

**FR24** Below 768 px the sidebar is a drawer that a header button opens. Pages: the shell. Check: `compact-header.test.tsx`.

**FR6** The sidebar lists, in order: the app's name with search and create; Inbox with its count; the person's other pages (`NAV_DESTINATIONS`); pinned records; then projects. A section heading is `Heading size="label"`, `muted-foreground`, and folds its section; the fold is kept per browser. Linear: the sidebar's order. Pages: the shell. Check: reviewer.

**FR7** A page's `h1` names what the page holds, as a noun ("Machine logins"), never an instruction. A task on the page is a section under it, with its own heading. No other heading on the page repeats the `h1`. Linear: the view header's title. Check: `machine-login-page.layout.test.tsx`; reviewer.

**FR8** Each page the fork draws, except not-found, marks one destination row as current. A page with no row of its own marks the row of the page it belongs to (a destination's `members` in `src/commands/destinations.ts`): the machine login page marks Machines. Linear: the sidebar's current row. Pages: the shell. Check: `sidebar.test.tsx`.

**FR9** The account is a menu on the app's name, at the sidebar's top: it names who is signed in, then the person's page, Flags and Sign out. The sidebar has no footer. A section with no rows is not drawn. Linear: the workspace menu. Pages: the shell. Check: `navigation-panel.test.tsx`; `sidebar.test.tsx`.

**FR10** A sidebar row shows its name once; a second form of it, such as a project's key, goes in its tooltip. But a project row with no name, or a name another project's row shows, shows its key instead; a project named as its key shows it once, with no tooltip. Linear: a team row. Check: `sidebar.test.tsx`; reviewer.

**FR11** Besides the account menu on the app's name (FR9), each button in the sidebar's name row and at the right of the narrow top bar is an icon button with a tooltip that names it. Linear: the sidebar's icon buttons. Pages: the shell. Check: `navigation-panel.test.tsx`; `compact-header.test.tsx`.

**FR12** A page shows each fact once: the breadcrumb, the header, the properties panel and the body never repeat one, except the record's key, which the breadcrumb and the properties panel both show (IV4). FR7 holds the case of the `h1`. Check: reviewer.

**FR13** A page reads at a glance: on its screenshot blurred by 6 px, the title, the state and the main action still stand out. Check: reviewer, on the light and dark screenshots of the pull request.

**FR14** A settings page is one column of sections (`SettingsSection`), each under a `Heading size="section"`. A row holds its label, and a hint under it, at the left and its control at the right. A record that a setting lists (a machine, a token) opens as a record page (IV1). Linear: the settings pages. Pages: settings. Check: reviewer.

## Lists (LR)

**LR1** A list row is one line (`h-list-row-1`). The Inbox and Answered by you rows are two lines (`h-list-row-2`). Nothing wraps: the title truncates (TY15), and shows a tooltip only when it is cut. No border, card or gap between rows. Linear: the issue list. Pages: Inbox, agents, project issues, priorities, machines, broadcasts, answers. Check: `packages/ui/src/blocks/list-row/list-row.test.tsx`; reviewer.

**LR19** The row of a record other than an issue (LR2) shows, left to right: its state glyph, its id, its title, then its metadata at the right. Linear: the issue row. Pages: every list. Check: reviewer against the row's screenshot.

**LR18** The whole row is the link; a control inside the row (a status glyph, a checkbox) stops the click from reaching the row. Linear: the issue row. Check: `packages/ui/src/blocks/list-row/list-row.test.tsx`.

**LR6** The selection box shows when the pointer is near the row's left edge and on every row while a selection exists. A row has no other hover buttons: its actions are in its context menu, the command menu and their keys. Linear: the hover checkbox. Check: `packages/ui/src/blocks/list-row/list-row.test.tsx`; reviewer.

**LR7** A list groups by one field at a time. A group header row is `h-list-row-1`, `bg-muted`, sticky under the view header, and shows the group's glyph, its name, its count and its fold (LR15). The rows in a group hide the field the list groups by. Linear: grouping. Pages: project issues, Inbox, agents, priorities. Check: `packages/ui/src/blocks/group-header/group-header.test.tsx`; reviewer.

**LR15** A click on a group header's fold icon or on the header, or Enter or Space on the header, folds its group (LR7); no letter key does, because `t` starts upstream's issue-page chords. Pages: project issues, Inbox, agents, priorities. Check: `packages/ui/src/blocks/group-header/group-header.test.tsx`; reviewer.

**LR8** One Display button, or `Shift+V`, opens a popover with the view's choices: group by, order by and, on the Inbox, thread order. The URL holds the view tab, the filters, the grouping and the sort order; the browser keeps thread order for the reader. Linear: display options. Pages: every list page. Check: `src/features/inbox/bar.test.tsx`; `src/navigation/inbox-address.test.ts`; reviewer for the tab.

**LR9** Filters show as removable chips in a row under the header, one per filter, each reading field, operator and value (`Status | is | Todo | ×`), with Clear filters at the end. `f` opens the filter picker; `Alt+Shift+F` clears every filter. Linear: filters. Pages: every list page. Check: INB-74, INB-83 and INB-85.

**LR11** A grouped list has no column header row: its group header names the group and its count (LR7). Linear: grouped lists. Pages: every grouped list. Check: reviewer.

**LR12** By default a row shows at most four metadata values at its right. A property that most rows leave empty is off by default. Pages: every list page. Check: reviewer.
