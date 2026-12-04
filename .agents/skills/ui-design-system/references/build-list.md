# The build list

The rules for parts that are not built yet, one section per part. A rule here keeps its ID and has no word cap. When its part and the test its section names land, the rule moves to its reference under the same ID, and its check names that test.

The last section lists the tests that standing rules owe.

## The sidebar's drag

The drag on the sidebar's edge; the width is fixed today. A shell test for the drag and the kept width, in `src/shell/sidebar.test.tsx`, moves FR15 back.

**FR15** A person can drag the sidebar's edge (FR1) between 200 and 320 px, and the width is kept per browser. Linear: the sidebar, resizable by drag. Pages: the shell. Check: (new) a shell test for the drag and the kept width.

## The view header's switches and its row

The list or board switch and the properties panel's switch at the right of `ViewHeader`; no page has a board or a record view. A case for each in `packages/ui/src/blocks/view-header/view-header.test.tsx` moves FR16 back.

The view header taking over the row that holds Show sidebar; today that row is the content panel's own. A case in `src/shell/app-shell.test.tsx`, on a page with a view header, moves FR23 back.

**FR16** At the right of the view header (FR3), the list or board switch comes before Display, and on a record the properties panel's switch comes after it. Linear: the view header. Pages: every list page and record page. Check: (new) a view header test for each switch; reviewer.

**FR23** While the sidebar is hidden, the view header (FR3) takes over the row that holds Show sidebar (FR22). Pages: the shell. Check: (new) a shell test on a page with a view header.

## List keys and the shared highlight

One highlight and the keys that move and open it, shared by every list; no fork list uses them, since the Inbox's list drives a reading pane (IV8). A shared list-keys test moves LR3 and LR4 back.

**LR3** One highlight per list, shared by the pointer and the keyboard. `j` or `↓` and `k` or `↑` move it; the pointer moves it on hover. The highlighted row is `bg-secondary`. No row is highlighted when the list opens. The highlight follows the record id through a refetch, not the row's position. A list that drives a reading pane, as the Inbox does, has no such highlight, because hover must not change the open row (IV8). Linear: list navigation. Check: (new) the shared list-keys test, with a refetch that adds a row above the highlighted one.

**LR4** Enter or a click opens the highlighted record. `$mod`+click opens it in a new tab. The whole row is the link; a control inside the row (a status glyph, a checkbox) stops the click from reaching the row. Linear: the issue row. Check: (new) the shared list-keys test, for Enter, a click, `$mod`+click and a click on a control in the row.

## Multi-select and bulk edit

The keys that select rows, the selection bar (`SelectionBar` in `packages/ui`, which no page mounts) and bulk edit. Tests for each key and for Escape move LR5 back; a test with three selected rows moves IE3 back.

**LR5** `x` selects or clears the highlighted row. Shift+click and `Shift+↓`/`Shift+↑` extend the selection; `$mod+a` selects every row. A selected row shows a checked box and `bg-muted`. With a selection, a bar at the bottom of the content panel names the count and the actions that apply; Escape clears the selection. Linear: multi-select and its bottom toolbar (Linear tints a selected row with its accent; this app does not). Pages: project issues, Inbox, agents. Check: (new) tests for each key and for Escape.

**IE3** With a selection, a property key or picker sets the value on every selected row. A toast names the count and offers Undo, under IE7's rules. Linear: bulk edit. Pages: project issues, Inbox, agents. Check: (new) a test with three selected rows.

## Display extras

A group's create button and glyph, empty groups, property chips and the display toggles that add a row's metadata; Display offers group by and order by alone today. Tests for each choice in `src/features/inbox/bar.test.tsx`, or in the first list that offers it, move LR14, LR16 and LR17 back.

**LR14** A group header (LR7) shows at the right a `+` that creates a record in that group. Empty groups are hidden unless Display shows them (LR16). Linear: grouping. Pages: project issues, Inbox, agents, priorities. Check: (new) a test for the `+` and empty groups; reviewer.

**LR16** Display's popover (LR8) also offers show empty groups, the properties a row shows (as toggle chips), and list or board. Linear: display options. Pages: every list page. Check: (new) a test for each choice; reviewer.

**LR17** The view's display choices (LR8, LR16) add metadata values to a row beyond the four LR12 allows by default. Pages: every list page. Check: (new) a test that a toggle adds a value; reviewer.

## The issue list

A list of issues; the fork draws none. Review of the first fork issue list's screenshot moves LR13 back.

**LR13** An issue row shows, left to right: the selection box, the priority glyph, the key (`muted-foreground`, tabular figures), the status glyph, the title (`foreground`), then at the right labels, the project, the claim or assignee avatar, and the update time (`muted-foreground`). Linear: the issue row. Pages: every list. Check: reviewer against the row's screenshot.

## The board

A list drawn as status columns; no page draws a board. A test for `$mod+b` and the board's columns moves LR10 back.

**LR10** `$mod+b` switches a list between list and board where the page has both. A board column is a status, 280 px wide; a card is the row's content on two lines, with no shadow. Linear: board layout. Pages: project issues. Check: (new) a test for `$mod+b` and the board's columns; reviewer.

## The peek

A record's peek over a list; no list opens one. A browser test per list moves IV3 back.

The panel that opens a record over its list (IV3). The peek's tests move SU10 back.

**IV3** On a list, Space opens the highlighted record in a peek: a panel at the right of the content panel, 480 px wide, over the list, with the record's header, properties and body. Holding Space shows the peek only while the key is down. The list keeps the highlight and its keys: `j` and `k` move it, and the peek follows. Enter opens the record's page. Escape or Space closes the peek. The peek is in the URL, so a reload keeps it. Linear: peek. Pages: project issues, agents, priorities. Check: (new) a browser test per list: Space, `j`, Enter, Escape, and a reload that keeps the peek.

**SU10** On a list, a record opens as the peek (IV3). Linear: the peek. Check: the peek's tests; reviewer.

## The record page's keys

The keys that hide and show a record's properties panel; no page mounts `RecordView`, `]` is not bound, and `Shift+M` toggles upstream's margin today. A test for each key on the first record page moves IV9 back.

**IV9** `Shift+M` and `]` hide and show a record's properties panel (IV1). Linear: the details pane (`]`). Pages: issue, document, agent, priority, machine. Check: (new) a test for each key.

## Activity

A record's activity; upstream's activity widget draws it until the fork rebuilds it. Review of the rebuilt widget's first page moves IV7 back.

**IV7** Activity is one line per event: a 14 px icon, the actor, the change, and the time at the right in `muted-foreground`. A comment is a block with the author's avatar and name. Oldest first, with the composer last. Linear: issue activity. Pages: issue, document (when the activity widget is rebuilt). Check: reviewer.

## The status table

One table of each status's glyph and label; `StateGlyph` takes its shape from the caller, and no page draws a status. A test that renders each status moves SP9 back.

**SP9** One status table holds the glyph and the label of each status in `ISSUE_STATUSES`. Pages: every list, board, peek and record of an issue. Check: (new) a test renders each status and fails on a missing label or two equal glyphs.

## In-place property edits

A property's picker, opened in place by a click or its key; `s`, `p` and `l` are not bound, and no picker shows a glyph. A test per property for pick, Escape and a refused write moves IE1, SP11 and SP12 back.

A property's glyph that opens its picker in place (IE1): no fork list or record draws one yet. The pointer-target probe in `packages/tl-dispatch/e2e/accessibility.e2e.ts`, run on IE1's glyphs, moves this rule back.

**IE1** A property changes where it shows. A click on its glyph or text, or its key (`s` status, `p` priority, `l` labels), opens its picker in place: the search field has focus, typing filters, arrows and Enter pick, Escape closes with no change. The picker closes before the write. The new value shows at once; if the server refuses the write, the old value comes back and a toast says why, as IE5 and IE6 say. Linear: property pickers on rows, cards and the details pane. Pages: lists, boards, peek, records. Check: (new) a test per property for pick, Escape and a refused write.

**SP11** A status or priority glyph's tooltip (SP4) also shows the key that changes it (IE1). Check: (new) a test reads each tooltip.

**SP12** A picker shows each value's glyph with its label (SP5). `1` to `9` pick the first nine rows. In a picker of several values (labels) the chosen values sort to the top. Linear: the status and priority menus. Check: (new) a test per picker.

**PT8** A glyph IE1 makes clickable is a control under 24 by 24 px: PT2 to PT7 hold for it. Check: (new) the pointer-target probe of `packages/tl-dispatch/e2e/accessibility.e2e.ts` for IE1's glyphs.

## In-place text edits

One inline-edit part of `packages/ui`, built with the first page that needs it. Its tests for Enter, blur and Escape move IE2 and IV11 back.

**IE2** Text edits in place where it shows (a title, a name, a description). A single field saves on Enter or blur and has no Save button. Escape restores the text. One inline-edit part of `packages/ui` does this, built with the first page that needs it; a page never builds its own click-to-edit field. Linear: inline editing. Check: (new) tests for Enter, blur and Escape on the inline-edit part.

**IV11** The record's title (IV5) edits in place (IE2): a click puts the cursor in it. No Edit button and no dialog. Linear: inline title editing. Pages: issue, document, priority. Check: (new) a test for Enter, blur and Escape.

## Forms

One form part and one field part of `packages/ui`, built with the next form the fork rebuilds. Their tests, with `$mod+Enter` and a dirty Escape, move IE4, FM5, FM6 and FM9 back.

A create form of the fork's own: `c` opens upstream's create today. A test per create form moves this rule back.

**IE4** A form with more than one field keeps an explicit submit: `$mod+Enter` submits it from any field, Escape closes it, and a form with changes asks first. A create form opens from the `?create=` URL key and shows its properties as a row of chips under the text fields, each opening the same picker as IE1. Linear: the create-issue form. Pages: create issue, new priority, settings sections. Check: (new) tests for `$mod+Enter` and a dirty Escape.

**FM5** A rebuilt form is one form part: the page gives its fields and its write, and the part owns the submit through `useWrite` (IE5), the field errors (FM2), the busy button (FM3) and the question before a form with changes closes (IE4). Build it with the next form the fork rebuilds. Pages: every rebuilt form. Check: reviewer.

**FM6** A field is one field part of `packages/ui`: its label, its hint, its error, and the `aria-describedby` and `aria-invalid` that link them (FM1, FM2). A page never writes those attributes itself. Build it with the next form the fork rebuilds. Pages: every rebuilt form. Check: reviewer.

**FM9** A form shows the fields that most records fill. A rarer field is added from a menu, and stays once it holds a value or an error. Linear: the create-issue form's properties. Pages: every rebuilt form. Check: reviewer.

**FO7** After a create, the focus goes to the new record: its row on a list, or its title on its page. Check: (new) a test per create form.

## The primary button's key

A `packages/ui` button for the one filled action of a form, a dialog or an ask body, which shows its key with `Kbd`; no such part exists, and no primary button shows a `Kbd`. A test file beside the part moves CP18 back.

**CP18** The one filled button of CP12 is a `PrimaryAction`, which shows its key with `Kbd`. Check: a test beside `PrimaryAction`; reviewer.

## The command menu

The fork's own command menu: today `$mod+k` opens upstream's search palette (KB1). The palette tests, once written, move these rules back.

The modal list of search and commands that `$mod+k` opens (KB1). The command menu's tests move SU13 back.

**KB9** In the command menu, Right arrow on a record's row opens that record's actions as the menu's next list. Linear: the command menu's nested lists. Pages: all. Check: (new) the palette tests.

**KB10** In a record's actions list (KB9), Backspace in the command menu's empty field goes back to the first list with its search kept. On the first list it widens what the menu acts on, from the block or record in view to its project, as upstream's palette does. With words in the field it erases a letter. Linear: Backspace in an empty command menu steps back out of a nested list. Pages: all. Check: for the first list, upstream's `packages/dispatch/web/src/features/search/bar-scope.test.ts` and `packages/dispatch/e2e/going-bar.e2e.ts`; for the actions list, (new) the palette tests.

**KB11** The command menu's search finds values as well as commands: "done" finds "Status > Done", which sets the subject's status. Linear: the command menu finds a status by its name. Pages: all. Check: (new) the palette tests.

**KB14** The command menu (KB1) is a modal list about 640 px wide, near the top of the window, with a search field, grouped rows, and each row's key at its right. With a highlighted row, a selection or a record in view, the menu names that subject above the field and lists its commands first. Linear: the command menu, scoped to the selection and grouped by what has focus. Pages: all. Check: (new) the palette tests.

**SU13** Search and the app's commands are the command menu (KB1). Linear: the command menu. Check: the command menu's tests; reviewer.

## The record's menu

A record's context menu and its `⋯` menu, with sections and a selection: `packages/ui` has the menu parts, but no fork row, card or record opens a record's menu. A test that compares the two menus (CX1) moves these rules back.

A record's menu, opened by a right-click and by the `⋯` button of the record's header (CX1). The menu's tests move SU12 back.

The bottom sheet that the `⋯` menu opens as on a phone (CX4). A phone-width test of the `⋯` menu moves SU15 back.

**CX1** Right-click on a row, a board card, a link to a record or a record's header opens the record's menu: the same rows, sections and key hints as the record header's `⋯` button. Sections, in order: open, change (the property pickers first, as submenus), create, other, copy (one submenu), destructive. Linear: the issue context menu. Pages: every list, board and record. Check: (new) a test compares the two menus.

**CX2** On a selected row the menu acts on the whole selection and names its count in the first row. Linear: the context menu with a selection. Check: (new) a test with two selected rows.

**CX3** Right-click on body text or a field keeps the browser's own menu, and `Alt`+right-click always does. Linear: `Alt`+right-click. Check: (new) a test right-clicks the body text.

**CX4** A phone has no context menu. The `⋯` button opens the menu as a bottom sheet titled with the record's name. Check: reviewer on a phone.

**CX7** In a record's menu, a frequent action is a row of its section with its key. A submenu holds only a value picker, or three or more forms of one rare action. Linear: the issue context menu. Pages: every dropdown and context menu. Check: reviewer.

**SU12** A record's actions are its context menu and its `⋯` menu (CX1). Check: the menu's tests; reviewer.

**SU15** On a phone the `⋯` menu opens as a bottom sheet (CX4). Check: a phone-width test of the `⋯` menu; reviewer.

## One-key commands and copy

The one-key commands on a list, a peek or a record, and the copy commands: the catalog binds none of these keys yet. A test per key and subject moves these rules back.

The one helper in `src/browser` that writes the clipboard, built with the first copy command (KB5); no copy command exists yet. A test beside the helper moves VA6 back.

**KB3** On a list, a peek or a record, one-key commands act on the selection, else the highlighted row, else the record in view: `s` status, `p` priority, `l` labels, `x` select, `$mod+Backspace` archive or delete (with a confirm when it cannot be undone). Upstream's keys stay where it has them: `a` approves on the issue page, and on the board `h` and `l` move between columns, so there labels open from the menu or the palette. Linear: issue keys (Linear's `a` assigns). Pages: project issues, Inbox, agents, priorities, the issue page. Check: (new) a test per key and subject.

**KB5** Copy commands: `$mod+.` copies the record's key, with upstream's `Shift+Y` as a second key; `$mod+Shift+,` copies its link, with upstream's `y`. One command holds both keys. A toast confirms the copy. Linear: `$mod+.` and `$mod+Shift+,`. Pages: lists, peek, records. Check: (new) a test for each key.

**VA6** A copy goes through one helper in `src/browser`, built with the first copy command, which shows the copy's toast (KB5) and says so when the browser refuses the clipboard. Check: a test beside the helper; reviewer.

## Key hints on a touch screen

`Kbd` in `packages/ui` does not hide yet on a device whose main pointer is coarse. A `Kbd` test moves this rule back.

**KB13** A key hint (`Kbd`) hides on a device whose main pointer is coarse and cannot hover, where a keyboard is unlikely. Check: (new) a `Kbd` test; reviewer on a phone.

## Toasts

The toast store in the status corner: `ToastProvider` and `ToastViewport` of `packages/ui`, mounted, with their timing and their limit. No fork file mounts them yet. A test of the status corner with toasts (`src/shell/status-corner.test.tsx`) moves these rules back.

The toast that shows the result of an action (TO1). `packages/ui` has a toast part, and no page of the app shows one yet. The test of the first action that shows one moves SU14 back.

**TO2** A toast closes after 5 s, or 8 s with an action, and stays while the pointer is on it. Escape does not close it. Linear: a hovered toast stays. Check: (new) a test.

**TO3** A success or an info toast is `role="status"`; a failure is `role="alert"` and says what failed and what to do. Check: (new) a test reads the role.

**TO4** At most three toasts show at once; the oldest goes first. Check: (new) a test.

**SU14** The result of an action is a toast (TO1). Check: the toast's tests in the app; reviewer.

## The metadata line

A part that draws one line of metadata with a middle dot between its values; `packages/tl-dispatch/src/features/machine-login/record-facts.tsx` writes `" · "` by hand today. A design-rule case in the design-rule tests that refuses a hand-written `" · "` moves VA3 back.

**VA3** One line of metadata separates its values with a middle dot that one part draws. A page never writes `" · "` by hand. A document's title is not a line of metadata. Check: a design-rule case in the design-rule tests, once the part exists; reviewer.

## Owed tests

| Rule | The test | Where it goes |
| --- | --- | --- |
| TK2 | Each dark block sets every colour the light block sets. | `packages/ui/src/styles/styles.test.ts` |
| CP10 | Render each part of `packages/ui` and find `data-slot` on its root and on each sub-part. | - |
| CP12 | `expectOnePrimary`: before it removes each rendered tree, the test setup finds exactly one filled button (`default` or `destructive`) in each form that submits, each dialog with an action and each ask body. | `packages/tl-dispatch/tests/setup.ts` |
| CP13 | A layering row refuses an icon package other than `lucide-react`. | `packages/tl-dispatch/tests/layers.table.ts` |
| VA2 | A design-rule case refuses a dash, "None" or "N/A" written as a value. | the design-rule tests |
| TY15 | A browser test draws each rebuilt list and record with a 60-character name, a three-line value and twelve items where it lists items, and finds no text outside its box. | `packages/tl-dispatch/e2e/routes.e2e.ts` |
| FR1 | A shell test that the sidebar is 240 px wide. | `packages/tl-dispatch/src/shell/sidebar.test.tsx` |
| FR3 | The axe run with its `page-has-heading-one` rule, which the WCAG tags it runs leave out. | `packages/tl-dispatch/e2e/accessibility.e2e.ts` |
| LR1 | A browser test that measures the list rows' heights. | `packages/tl-dispatch/e2e/inbox/one-row-every-width.e2e.ts` |
| LR7 | A browser test that a group header stays under the view header while its group scrolls. | - |
| LR15 | A test that Enter and Space on a group header fold its group. | `packages/ui/src/blocks/group-header/group-header.test.tsx` |
| IV6 | A test that renders an empty property value as `Add <property>` in `muted-foreground`. | - |
| SP3 | A test that renders each priority and each urgency and reads its level. | `packages/tl-dispatch/src/parts/priority/priority-bars.test.tsx` |
| SP4 | A test that reads each glyph's `aria-label`, its tooltip and its label in a picker. | `packages/tl-dispatch/src/features/inbox/row.test.tsx` |
| SP5 | A test per picker: its values in their order, the current value checked, typing filters. | `packages/ui/src/blocks/filter-menu/filter-menu.test.tsx` |
| PT2 | The pointer-target probe (PT2 to PT6) runs on each other page of the fork that draws a `checkbox`, `radio-group-item`, `slider-thumb` or `truncated-text` slot, not only on the machine login page. | `packages/tl-dispatch/e2e/accessibility.e2e.ts` |
| ES1 | The Inbox list, drawn with no rows, shows ES1's empty view. | `packages/tl-dispatch/src/features/inbox/list.test.tsx` |
| ES1 | The machine logins list, drawn with no rows, shows ES1's empty view. Today it draws one muted cell ("No live machine logins."), so the change is owed with its test. | `packages/tl-dispatch/src/features/machine-login/machine-logins.test.tsx` |
| ES2 | The Inbox list, drawn with filters that match nothing, says so and offers Clear filters, and Clear filters clears them. | `packages/tl-dispatch/src/features/inbox/list.test.tsx` |
| ES5 | An owed fix and its test. Today, when the reader clears the Inbox list's agent filter or leaves `?section=needs-you`, the threads read turns on, and until that read first answers the list goes back to loading and draws its skeleton. After the fix the rows stay. The test holds the server's answer, makes that change, and finds the old rows and no skeleton. | `packages/tl-dispatch/src/features/inbox/list.test.tsx` |
| FO3 | Closing a Select puts the focus back on its trigger. | `packages/ui/src/ui/select.test.tsx` |
| FO3 | Closing a Combobox's list puts the focus back on its input. | `packages/ui/src/ui/combobox.test.tsx` |
| FO3 | Closing the Inbox drawer that Peek opened puts the focus back on Peek. | `packages/tl-dispatch/src/shell/app-shell.test.tsx` |
| FO4 | On each list other than the machine logins list that has an archive or a delete, the highlight moves to the next row after one, else to the previous row. | - |
| FO5 | A browser test opens a record from its list, goes back, and finds the list's highlight and scroll position as they were. | - |
