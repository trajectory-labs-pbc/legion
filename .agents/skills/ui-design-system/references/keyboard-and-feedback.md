# Keyboard, menus and feedback

Keys come from the command catalog (`.agents/skills/commands/SKILL.md`); this file says which keys and surfaces a page owes.

## Keyboard and the command menu (KB)

**KB1** `$mod+k` opens the command menu on every page: a modal list about 640 px wide, near the top of the window, with a search field, grouped rows, and each row's key at its right. With a highlighted row, a selection or a record in view, the menu names that subject above the field and lists its commands first. Linear: the command menu, scoped to the selection and grouped by what has focus. Pages: all. Check: (new) the palette tests.

**KB2** Every action is one command in the catalog. Each surface that offers it shows its key: the tooltip, the menu row, the palette row. A page never binds a key outside the catalog. Linear: keys in tooltips and context menus. Check: the catalog's load-time checks; reviewer for a key bound outside the catalog.

**KB3** On a list, a peek or a record, one-key commands act on the selection, else the highlighted row, else the record in view: `s` status, `p` priority, `l` labels, `x` select, `$mod+Backspace` archive or delete (with a confirm when it cannot be undone). Upstream's keys stay where it has them: `a` approves on the issue page, and on the board `h` and `l` move between columns, so there labels open from the menu or the palette. Linear: issue keys (Linear's `a` assigns). Pages: project issues, Inbox, agents, priorities, the issue page. Check: (new) a test per key and subject.

**KB4** `g` then a letter goes to a page (`NAV_DESTINATIONS`); `o` opens the highlighted row's page (no key sequence starts with `o`); `c` creates the page's main record; `/` focuses search. Linear: `G` chords, `C` create, `/` search. Pages: the shell. Check: the navigation command tests.

**KB5** Copy commands keep upstream's keys, both of them, beside Linear's, because no upstream capability is lost: `$mod+.` copies the record's ID, with upstream's `Shift+Y` as its second key; `$mod+Shift+,` (written `$mod+<`, the character the key engine matches) copies its link; upstream's `y` copies its reference (`CopyRefButton`). One command holds each set of keys, and each works only where the record kind has that copy (RF4). A toast confirms the copy, as Linear does, never a tooltip. Linear: `$mod+.` and `$mod+Shift+,`. Pages: peek, records. Check: `src/parts/refs/record-copies.test.tsx` presses each key.

**KB6** A tooltip shows on hover after about 500 ms and at once on keyboard focus. It holds the action's name and its key, on one line. An icon-only button always has one. Linear: tooltips with key hints. Check: the HotkeyTooltip tests.

**KB7** `?` opens the shortcuts sheet, which lists every command with a key in this scope, grouped, from the catalog. Linear: the keyboard help (`?`). Check: the sheet tests.

**KB8** A toast's Undo is the only undo. `$mod+z` stays the browser's in a field and has no app command; a global undo is later work. Linear: `$mod+z` undoes almost every write and returns to its page. Check: reviewer.

## Context menus (CX)

**CX1** Right-click on a row, a board card, a link to a record or a record's header opens the record's menu: the same rows, sections and key hints as the record header's `⋯` button. Sections, in order: open, change (the property pickers first, as submenus), create, other, copy (one submenu), destructive. Linear: the issue context menu. Pages: every list, board and record. Check: (new) a test compares the two menus.

**CX2** On a selected row the menu acts on the whole selection and names its count in the first row. Linear: the context menu with a selection. Check: (new) a test with two selected rows.

**CX3** Right-click on body text or a field keeps the browser's own menu, and `Alt`+right-click always does. Linear: `Alt`+right-click. Check: (new) a test right-clicks the body text.

**CX4** A phone has no context menu. The `⋯` button opens the menu as a bottom sheet titled with the record's name. Check: reviewer on a phone.

## The pointer (PT)

**PT1** Controls and links to pages of the app keep the default cursor: no `cursor-pointer` on a button, a row, a menu item, a tab or an in-app link. Only a link that leaves the app shows the pointer, which the browser gives it: no class sets it. No preference turns pointers on. Linear: no pointer cursors except on links to other sites (Linear offers a preference; this app does not). Check: the design-rule tests refuse a pointer cursor in tl-dispatch; `packages/ui`'s style test refuses it in the components.

## Empty and loading states (ES)

**ES1** An empty view shows, centred on both axes in the list's column: a 32 px muted icon, a one-line title, one sentence that says why it is empty, and at most one action with its key. No illustration. Linear: empty views offer the create action (Linear draws an illustration; this theme uses an icon). Pages: every list. Check: (new) a test renders each list with no rows.

**ES2** A view whose filters match nothing says so ("No issues match these filters") and offers Clear filters. Linear: the filtered Inbox's empty state. Check: (new) a test.

**ES3** An empty Inbox says the person is done ("You have no open asks") with no action. Check: reviewer.

**ES4** While data loads, a list shows still skeleton rows at the row height, with no shimmer, and a record shows its frame; never a spinner in the middle of the panel. Show the skeleton only after about 200 ms. There is one skeleton: `ListRow`'s own skeleton form, at the row's inset, under the page's real header. The route's fallback and the read's loading state draw the same thing, after one 200 ms wait counted from the navigation. Skeleton rows have the list's line count and sit in the list's `py-1` block (GP3), so nothing moves when the rows land. A grouped list's skeleton starts with a still band (`GroupHeaderSkeleton`) above that block, where its first group's header draws. A list draws 8 skeleton rows, and a titled list inside a page 3, whichever part draws them, so the read's skeleton never redraws the fallback's with another count. A table's skeleton is its own head and still cells in its rows, on the table's edges (`TableSkeleton`), never list rows. A record page's skeleton is `RecordView`'s frame: its header bar with a skeleton breadcrumb, and a skeleton title on the real measure beside the panel's column or the outline's width, so the title does not move when the record lands; no rows (`RecordSkeleton`, its `side` from `recordLayout`). A conversation shows still turns while it connects (`TurnsSkeleton`), never "Nothing yet", and the shell's live view falls back to `RecordSkeleton` while its code loads. A dashboard's is its header bar and its cards' outlines in the metric grid, and no rows (`DashboardSkeleton`). A pane's body is three skeleton lines (`PaneSkeleton`). The skeleton's header bar is flush, where the real header draws, on every route and at first paint: no padding moves it. A route's fallback is the skeleton its layout names: rows on a list route (`listLayout`, `twoLineListLayout`), the band and then the rows on a grouped list's (`groupedListLayout`, and the Inbox's `inboxLayout` unless it groups by none), `RecordSkeleton` on a record route (`recordLayout`, the one layout a record route takes, IV4) and the cards' outlines on a dashboard route (`dashboardLayout`), so nothing moves or changes width when the page's code arrives; on another route it is the header bar alone. No view draws an empty panel or a 'Loading…' sentence while it reads. Check: `src/loading/page-skeleton.test.tsx`, `src/loading/table-skeleton.test.tsx` and `pageFallbackOf`'s test; reviewer.

**ES5** An empty section inside a page is one `Text tone="muted"` line on the gutter, or in a record on the text's edge, with no icon. A figure with no value reads "No data", never a dash. Check: reviewer.

**ES6** A failed read of a page is `ErrorState` under the page's real header: the title `Could not load <noun>.`, one sentence, and Retry in `action` (`size="sm"`, outline) where a second try can work, `loading` while it reads again. It is drawn in one place, `PageFailure` of `src/parts/read-view`, which `ReadView kind="list"` uses and a page with its own read states calls. A failed read of a part (a section, a pane's body, a sidebar section) is the compact `ReadFailure` on the gutter, or in a record on the text's edge, which `ReadView kind="section"` and `kind="pane"` draw; both peeks read through `ReadView kind="pane"`. A failure is never a muted sentence, and Retry is never inside `description`. The noun names what the page holds ("the agents", "your answers"), and the sentence is never the server's raw message. A record page's state sits under its header's bar and breadcrumb, so the way back stays. A read Dispatch refused for good (403, 404) has no Retry (IE5). Pages: every page, every peek and pane. Check: the design rule `pageFailure` refuses an `ErrorState` outside `src/parts/read-view`; `src/parts/read-view/read-view.test.tsx`; reviewer.

## Toasts (TO)

**TO1** A toast is one line in the bottom-right corner (the shell's status corner): an icon, the text, and at most one action. A reversible write offers Undo. A toast about a moved or created record links to it. A copy (RF4) says what it copied ("Copied link"). Linear: toasts with Undo and links. Pages: all. Check: the status-corner tests.

**TO2** A toast closes after 5 s, or 8 s with an action, and stays while the pointer is on it. Escape does not close it. Linear: a hovered toast stays. Check: (new) a test.

**TO3** A success or an info toast is `role="status"`; a failure is `role="alert"` and says what failed and what to do. Check: (new) a test reads the role.

**TO4** At most three toasts show at once; the oldest goes first. Check: (new) a test.

## Motion (MO)

**MO1** Row hover and highlight change with no transition, in and out. Linear: the hover with no fade-out. Check: reviewer; (new) the MO2 test.

**MO2** Motion is one opacity fade, in and out, from three class constants of `packages/ui/src/lib/overlay-styles.ts`. `popupMotion` (`--duration-popup`, 150 ms) is for a popover, menu, select, combobox, tooltip, hover card or toast, and for a status corner line, which has the toast's surface. `modalPopupMotion` (`--duration-modal`, 200 ms) is for a dialog, alert dialog, sheet, drawer and their scrim. `panelMotion` (`--duration-modal`, through `@starting-style`) is for a part the app shows in the page: a peek, a reading pane, a selection bar, an inline alert. It fades in, and the part leaves at once, as Linear's peek does. `panelMotion` runs only when the part mounts: content that changes inside a part already shown (the pane following the highlight) changes at once. A fold opens and closes at once, and so does its mark (LR7). The one motion that is not a fade is `Spinner`'s turn inside a control that waits. Every part that appears or leaves takes one of the three. Check: `packages/ui`'s style test holds the components to them; the design-rule tests refuse any `transition*`, `duration-*`, `ease-*`, `delay-*` or `animate-*` class in tl-dispatch, so a page can only use the constants.

**MO3** No stagger on lists, no blur, no move or scale when an overlay opens, no scale on press, no bounce, no pulse or shimmer. Linear: removed its pulsing animation. Check: reviewer.

**MO4** Every animation is `motion-safe:`, so the system's reduced-motion setting stops it. Linear: reduced motion follows the system. Check: the design-rule tests.

## Focus (FO)

**FO1** Focus shows as a 2 px `outline-focus` outline, only for keyboard focus (`focus-visible`), on every control, a dialog's first field included. Linear removes the outline on its quick-create dialog; this theme does not. Check: the design-rule tests.

**FO2** A focused row draws its outline inside the row (`-outline-offset-2`), so the list does not clip it. Check: reviewer.

**FO3** Closing a menu, a picker, a dialog or a peek puts focus back on the control or row that opened it. Check: (new) a test per overlay.

**FO4** After an archive or a delete from a list, the highlight moves to the next row, else the previous one. Check: (new) a test.

**FO5** Back from a record to its list restores the highlight and the scroll position. Check: (new) a browser test.
