# Keyboard, menus and feedback

Keys come from the command catalog (`.agents/skills/commands/SKILL.md`); this file says which keys and surfaces a page owes.

## Keyboard and the command menu (KB)

**KB1** `$mod+k` opens the command menu on every page: a modal list about 640 px wide, near the top of the window, with a search field, grouped rows, and each row's key at its right. With a highlighted row, a selection or a record in view, the menu names that subject above the field and lists its commands first. Linear: the command menu, scoped to the selection and grouped by what has focus. Pages: all. Check: (new) the palette tests.

**KB2** Every action is one command in the catalog. Each surface that offers it shows its key: the tooltip, the menu row, the palette row. A page never binds a key outside the catalog. Linear: keys in tooltips and context menus. Check: the catalog's load-time checks; reviewer for a key bound outside the catalog.

**KB3** On a list, a peek or a record, one-key commands act on the selection, else the highlighted row, else the record in view: `s` status, `p` priority, `l` labels, `x` select, `$mod+Backspace` archive or delete (with a confirm when it cannot be undone). Upstream's keys stay where it has them: `a` approves on the issue page, and on the board `h` and `l` move between columns, so there labels open from the menu or the palette. Linear: issue keys (Linear's `a` assigns). Pages: project issues, Inbox, agents, priorities, the issue page. Check: (new) a test per key and subject.

**KB4** `g` then a letter goes to a page (`NAV_DESTINATIONS`); `o` opens the highlighted row's page (no key sequence starts with `o`); `c` creates the page's main record; `/` focuses search. Linear: `G` chords, `C` create, `/` search. Pages: the shell. Check: the navigation command tests.

**KB5** Copy commands: `$mod+.` copies the record's key, with upstream's `Shift+Y` as a second key; `$mod+Shift+,` copies its link, with upstream's `y`. One command holds both keys. A toast confirms the copy. Linear: `$mod+.` and `$mod+Shift+,`. Pages: lists, peek, records. Check: (new) a test for each key.

**KB6** A tooltip shows on hover after about 500 ms and at once on keyboard focus. It holds the action's name and its key, on one line. An icon-only button always has one. Linear: tooltips with key hints. Check: the HotkeyTooltip tests.

**KB7** `?` opens the shortcuts sheet, which lists every command with a key in this scope, grouped, from the catalog. Linear: the keyboard help (`?`). Check: the sheet tests.

**KB8** A toast's Undo is the only undo. `$mod+z` stays the browser's in a field and has no app command; a global undo is later work. Linear: `$mod+z` undoes almost every write and returns to its page. Check: reviewer.

**KB9** In the command menu, Right arrow on a record's row opens that record's actions as the menu's next list. Linear: the command menu's nested lists. Pages: all. Check: (new) the palette tests.

**KB10** In a record's actions list (KB9), Backspace in the command menu's empty field goes back to the first list with its search kept. On the first list it widens what the menu acts on, from the block or record in view to its project, as upstream's palette does. With words in the field it erases a letter. Linear: Backspace in an empty command menu steps back out of a nested list. Pages: all. Check: for the first list, upstream's `packages/dispatch/web/src/features/search/bar-scope.test.ts` and `packages/dispatch/e2e/going-bar.e2e.ts`; for the actions list, (new) the palette tests.

**KB11** The command menu's search finds values as well as commands: "done" finds "Status > Done", which sets the subject's status. Linear: the command menu finds a status by its name. Pages: all. Check: (new) the palette tests.

**KB12** A tooltip only names its control: the action and its key (KB6). A fact that the screen shows nowhere else goes on the page, or in a popover that a click opens, because a touch screen and a screen reader do not show a tooltip. A second form of a name the row shows (FR10), a destination's description (FR1), the whole text of a cut string (LR1) and the note of a failure's toast past its one line (TO1) may stay in a tooltip. Check: reviewer.

**KB13** A key hint (`Kbd`) hides on a device whose main pointer is coarse and cannot hover, where a keyboard is unlikely. Check: (new) a `Kbd` test; reviewer on a phone.

## Context menus (CX)

**CX1** Right-click on a row, a board card, a link to a record or a record's header opens the record's menu: the same rows, sections and key hints as the record header's `⋯` button. Sections, in order: open, change (the property pickers first, as submenus), create, other, copy (one submenu), destructive. Linear: the issue context menu. Pages: every list, board and record. Check: (new) a test compares the two menus.

**CX2** On a selected row the menu acts on the whole selection and names its count in the first row. Linear: the context menu with a selection. Check: (new) a test with two selected rows.

**CX3** Right-click on body text or a field keeps the browser's own menu, and `Alt`+right-click always does. Linear: `Alt`+right-click. Check: (new) a test right-clicks the body text.

**CX4** A phone has no context menu. The `⋯` button opens the menu as a bottom sheet titled with the record's name. Check: reviewer on a phone.

**CX5** A separator is a direct child of the menu's content, between two rows or groups, never at a group's edge. It draws only between two rows: never first, never last, and once where two meet; a group counts as a row. The separator does this in CSS, so a row, or a whole group, that a caller leaves out leaves no stray line. A caller leaves out a group it has no rows for, label and all. Linear: menu sections divided by one line. Pages: every dropdown and context menu. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`.

**CX6** When one row of a menu leads with a marked element, or is a checkbox, every other row and each group label keeps the icon's room, so the labels line up. The menu does this: a caller never pads a row. A row marks its leading element (an icon, or an avatar, dot or image in its place), and only that, with `data-icon="inline-start"`, as on a Button. An unmarked leading element gives no room, and a mark elsewhere, such as on a trailing badge's icon, drops a plain row's room and gives it to every other row. The room fits a 16 px leading element, the size of an icon, so an avatar left at its default `size`, a dot or an image takes `size-4` or sits in a 16 px box. A checkbox row always keeps its check's room, so an icon it holds sits after the check and its label starts later. Linear: menu labels line up whether a row has an icon or not. Pages: every dropdown and context menu. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`; reviewer for a leading element without the mark, for a marked leading element not 16 px wide, and for an `inline-start` mark on anything but a row's leading element.

**CX7** In a record's menu, a frequent action is a row of its section with its key. A submenu holds only a value picker, or three or more forms of one rare action. Linear: the issue context menu. Pages: every dropdown and context menu. Check: reviewer.

## The pointer (PT)

**PT1** Controls and links to pages of the app keep the default cursor: no `cursor-pointer` on a button, a row, a menu item, a tab or an in-app link. Only a link that leaves the app shows the pointer, which the browser gives it: no class sets it. No preference turns pointers on. Linear: no pointer cursors except on links to other sites (Linear offers a preference; this app does not). Check: the design-rule tests refuse a pointer cursor in tl-dispatch; `packages/ui`'s style test refuses it in the components.

**PT2** A control under 24 by 24 px grows its pointer target with a pseudo-element, never with a bigger glyph or box, so it looks the same. The controls: a 16 px checkbox, radio item or slider thumb, cut text that is a button, and a glyph IE1 makes clickable. The target is a 24 px square on the control's centre (`after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2`). Cut text takes a 24 px band across its line instead, only as wide as the text. Never an inset on a bordered box: the pseudo-element is placed inside the border, so `after:-inset-1` on a 16 px box is 22 px. The control is positioned, and neither it nor an ancestor clips the target (no `truncate` or `overflow-hidden` on the control, no `pr-0` on a table cell that holds one). No two targets overlap. A control inside a link with no `role` attribute, any element with `role="link"` or a tree row, or inside a focusable element with no `button`, `input`, `select`, `textarea` or `summary` tag and no `role` attribute, or inside an element with none of those tags and the role row (a grid row), region, group or tab panel, is not an overlap, nor is a control stacked above a row's stretched click area that is a pseudo-element (`::before`), as ListRow's select box sits above its content's: the control takes the click (LR4, LR6). Inside any other control it is. An option holds no control: its children are presentational (ARIA 1.2), and axe's `nested-interactive` rule fails an option that holds a focusable one, so a row that holds a select box takes another role, and an option that can be selected says so with `aria-selected`, not with a control. A range slider's two thumbs may overlap, as the thumbs themselves do: the thumb drawn on top takes the overlap. Linear: none; WCAG 2.2 SC 2.5.8 (Target Size, Minimum). Pages: every view the fork draws that draws one of these controls, not an upstream view the app shows; today the machine login page (cut text, and a sign-in's consent checkboxes). Check: a test beside each component in `packages/ui` for its target's classes; the browser test in `packages/tl-dispatch/e2e/accessibility.e2e.ts` probes the target of each `checkbox`, `radio-group-item`, `slider-thumb` and `truncated-text` slot on the machine login page, and finds no other control's target meeting it; (new) the same probe on each other page that draws one of these slots, else a reviewer; (new) the same for IE1's glyphs; reviewer for an ancestor that clips.

## Empty and loading states (ES)

**ES1** An empty view shows, centred in the panel: a 32 px muted icon, a one-line title, one sentence that says why it is empty, and at most one action with its key. No illustration. Linear: empty views offer the create action (Linear draws an illustration; this theme uses an icon). Pages: every list. Check: (new) a test renders each list with no rows.

**ES2** A view whose filters match nothing says so ("No issues match these filters") and offers Clear filters. Linear: the filtered Inbox's empty state. Check: (new) a test.

**ES3** An empty Inbox says the person is done ("You have no open asks") with no action. Check: reviewer.

**ES4** While data loads, a list shows still skeleton rows at the row height, with no shimmer, and a record shows its frame; never a spinner in the middle of the panel. A skeleton shows only after about 200 ms. A wait inside a page uses `useSkeleton` (`src/loading/page-skeleton.tsx`): once shown, its skeleton stays until the wait ends, and about 300 ms in all when the wait ends sooner, and one skeleton covers every wait before the page draws, so no blank comes between two skeletons. A read that fails waits out the hold as an answer does; a page whose code fails to load shows its error at once (MLR-07). A page's code wait shows the outlet's `PageFallback`. React's own Suspense throttle holds the outlet's fallback (`PageFallback`'s doc comment says for how long), so its skeleton, shown at 200 ms, may stand only about 100 ms. An issue page's code wait shows `IssuePageFallback` or `IssueFrameFallback` at once, as upstream does. Linear: views load in place, with no spinner in the panel. Pages: every page and list. Check: `page-skeleton.test.tsx` holds the 200 ms delay and the hold on a fake clock, and outside `act` a page after about 300 ms (at least 290 ms in the test) with no skeleton before 200 ms; MLR-03 holds the route's skeleton and its hold through the answer, on a fake clock and outside `act`, and one skeleton across the answer and the page's code outside `act`; MLS-14 holds the list's skeleton rows, their cells and their hold; INB-28 holds the Inbox list's skeleton and its hold on a fake clock, after an answer and after a failed read; MLR-07 holds that a failed code load shows its error with no hold; a reviewer holds that a list's own skeleton row (the Inbox list's, the machine logins table's) is as tall as that list's shortest loaded row; `PageSkeleton`'s rows stand for a page not yet drawn and match no one list.

**ES5** On a filter, sort or search change, the rows stay until the new rows come; no skeleton shows. Put `placeholderData: keepPreviousData` only on query keys the fork owns, never on upstream's query options. Search waits about 250 ms after typing stops before it asks again. Linear: a filtered list keeps its rows while it loads. Pages: every list with a filter, a sort or a search. Check: on the Inbox list, the ES5 test in `src/features/inbox/list.test.tsx` changes the sort, then a field filter, then the assignee filter, and finds the rows there and the list ready after each move, inside `act`; a reviewer holds that its search narrows the same held reads, and that setting `?agent=` or `?section=needs-you` turns the threads read off and starts no new read (`useInboxList` in `src/data/inbox/list.ts`). (new) Clearing its agent filter or leaving `?section=needs-you` turns its threads read on, and until that read first answers the list goes back to loading and draws its skeleton; the fix and its test are owed: with the server's answer held, a test makes that change and finds the old rows and no skeleton.

**ES6** An empty section of a page is one line: its heading, and its add action in `muted-foreground` ("Add link"). Pages: every record and settings page. Check: reviewer.

## Error states (ER)

A failed read draws through `ReadFailure`; a failed list through its own state with `lineOf` and `useFailureFocus`, as the Inbox list does; a failed count beside a row through `CountRetry` (`packages/tl-dispatch/src/data/read-failure.tsx`, `packages/tl-dispatch/src/features/inbox/list-states.tsx`, `packages/tl-dispatch/src/shell/row-count.tsx`). A part that joins its reads' `Read` states ranks them with `failedTogether` (`packages/tl-dispatch/src/data/read-join.ts`), and `refusalOf` decides whether a failed read offers Retry (`packages/tl-dispatch/src/data/read.ts`). `useRead`, `useReadFailure`, `refreshFailureOf` and the retry policy `readRetry` use `refusalOf`; upstream's default retry (`APP_QUERY_DEFAULTS.retry`) decides the automatic retry of the rest.

**ER1** A failed read shows its error inside the part it fills: the panel, a section or the line under a bar. The sidebar, the header and the rest of the page stay. Linear: a failed view keeps the app's frame. Pages: all. Check: the sidebar section tests; reviewer for a page's panel.

**ER2** The error says what failed ("Could not load machine logins.") and what to do: Retry, or nothing where nothing can help. Check: `read-failure.test.tsx`.

**ER3** Every failure but a 400, a 403 or a 404 keeps Retry: a 5xx, a 408, a 409, a 429, a dropped connection, a time-out, and the 404 the client answers once a route stays missing while a release rolls out. Every 400 is a refusal: while a release rolls out, an older process would refuse a value later added to a query it already parses, but no read the app sends does that, and its code cannot tell it from a query no process accepts. A failed refresh keeps the rows it shows. The retry policy never asks a refused read again by itself, and a read keeps the failure it showed while the same query is asked again, however often it fails meanwhile; its Retry shows it is busy while the ask is out, held offline included. A read that failed before its part mounted, or before its part moved to it, loads until it answers again: its part shows no failure and no busy Retry meanwhile. Check: `read-failure.test.tsx` and `read.test.tsx`; RVL-09; MLR-12; the sidebar tests; the Inbox list's `list.test.tsx`.

**ER4** A 403 gets no Retry and says the reader cannot see it. A 404 gets no Retry and says it was not found; a 404 of the page's own read shows the not-found page. A 400 gets no Retry and says only what could not load. When reads are refused differently, a 403 wins, then a 404. A refused count beside a row draws nothing, so Peek keeps its box. A Retry answered by a refusal gives its focus to the alert, or to the title of a failed list such as the Inbox list, except the compact header's Inbox line, which a refusal removes; a refused sidebar count and a not-found page have no alert either. Linear: a missing issue opens its not-found page. Check: `read-failure.test.tsx` and `read.test.tsx`; MLR-10, MLR-11, MLS-15, MLS-16, RVL-14; the sidebar and compact header tests; the Inbox list's `list.test.tsx` and `list-states.test.tsx`.

**ER5** When a read that can work again failed beside a refused one, Retry stays: it asks every read again, or, where a part joins its reads' `Read` states, every failed read that can work again, and it shows busy only while one of those is out. Check: `read-failure.test.tsx`; the Inbox list's `list.test.tsx`.

## Toasts (TO)

**TO1** A toast is one line in the bottom-right corner (the shell's status corner): an icon, the text, and at most one action. A reversible write offers Undo. A failure's toast shows the first line of its note, and its tooltip the rest; a write that Dispatch may have made shows "It may have been made", and its tooltip the whole note. A toast about a moved or created record links to it. Linear: toasts with Undo and links. Pages: all. Check: the status-corner tests.

**TO2** A toast closes after 5 s, or 8 s with an action, and stays while the pointer is on it. Escape does not close it. Linear: a hovered toast stays. Check: (new) a test.

**TO3** A success or an info toast is `role="status"`; a failure is `role="alert"` and says what failed and what to do. Check: (new) a test reads the role.

**TO4** At most three toasts show at once; the oldest goes first. Check: (new) a test.

## Motion (MO)

**MO1** Row hover and highlight change with no transition, in and out. Linear: the hover with no fade-out. Check: the design-rule tests refuse a transition of anything but opacity; reviewer for a row's hover and highlight, which fade nothing.

**MO2** Motion is a fade of 150 to 200 ms, opacity only: `duration-popup` (150 ms) or `duration-modal` (200 ms), as TK5 says. An exit is a fade no longer than the entry. Check: `packages/ui`'s style test holds it for the components. In tl-dispatch, the design-rule test refuses a transition of anything but opacity, `motion-safe:transition-colors` too, and each fade length and declaration that TK5 refuses.

**MO3** No stagger on lists, no blur, no move or scale when an overlay opens, no scale on press, no bounce, no pulse or shimmer. Linear: removed its pulsing animation. Check: the design-rule tests refuse a scale; reviewer for the rest.

**MO4** Every animation is `motion-safe:`, so the system's reduced-motion setting stops it. Linear: reduced motion follows the system. Check: the design-rule tests.

**MO5** A part that is in its first state when the page draws does not fade in: a fade runs only on a change the reader makes or sees happen. A peek or a dialog that the URL opens on load shows at once. Check: reviewer.

## Focus (FO)

**FO1** Focus shows as a 2 px `outline-focus` outline, only for keyboard focus (`focus-visible`), on every control, a dialog's first field included. A menu's rows, and a Select's or a Combobox's options, are the exception: the arrow keys move a highlight over them, and they draw no outline (`ITEM_CLASS` in `packages/ui/src/ui/dropdown-menu.tsx`, `listItemClass` in `packages/ui/src/lib/overlay-styles.ts`). Linear removes the outline on its quick-create dialog; this theme does not. Check: the design-rule tests; the Tab walk in `packages/tl-dispatch/e2e/accessibility.e2e.ts`, which finds this outline, on the control or on its `::before`, at each of the fork's Tab stops in each region the run opens, in light and dark (a stop whose nearest mark is a `data-upstream-view` one is upstream's and is left out, as the axe scan leaves it, and so is a stop in what the region leaves out; a menu is not walked).

**FO2** A focused row or scroll box draws its outline inside its box (`-outline-offset-2`), so the list or the frame around it does not clip it. Check: reviewer.

**FO3** Closing a menu, a picker, a dialog or a peek puts focus back on the control or row that opened it. Check: (new) a test per overlay.

**FO4** After an archive or a delete from a list, the highlight moves to the next row, else the previous one. Check: (new) a test.

**FO5** Back from a record to its list restores the highlight and the scroll position. Check: (new) a browser test.

**FO6** The Tab order is the order of the page: no `tabIndex` above 0. Check: `bun run lint` refuses a positive `tabIndex` in the app and in `packages/ui` (Biome's `noPositiveTabindex`).

**FO7** After a create, the focus goes to the new record: its row on a list, or its title on its page. Check: (new) a test per create form.
