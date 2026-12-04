# Keyboard, menus and feedback

Keys come from the command catalog (`.agents/skills/commands/SKILL.md`); this file says which keys and surfaces a page owes.

## Keyboard and the command menu (KB)

**KB1** `$mod+k` opens the command menu on every page. Linear: the command menu. Check: `src/shell/app-shell.test.tsx`.

**KB2** Every action is one command in the catalog. Each surface that offers it shows its key: the tooltip, the menu row, the palette row. A page never binds a key outside the catalog. Linear: keys in tooltips and menus. Check: `src/commands/schema.test.ts`; reviewer for a key bound outside the catalog.

**KB4** `g` then a letter goes to a page (`NAV_DESTINATIONS`); `o` opens the highlighted row's page (no key sequence starts with `o`); `c` creates the page's main record; `/` focuses search. Linear: `G`, `C` and `/` keys. Pages: the shell. Check: `src/shell/global-commands.test.tsx`; `src/commands/schema.test.ts`.

**KB6** A tooltip shows on hover after about 500 ms and at once on keyboard focus. It holds the action's name and its key, on one line. An icon-only button always has one. Linear: tooltips with key hints. Check: `src/commands/hotkey-tooltip.test.tsx`.

**KB7** `?` opens the shortcuts sheet, which lists every command with a key in this scope, grouped, from the catalog. Linear: the keyboard help (`?`). Check: `src/commands/shortcuts-sheet.test.tsx`; `src/commands/shortcuts-sheet.rows.test.ts`.

**KB8** A toast's Undo is the only undo. `$mod+z` stays the browser's in a field and has no app command; a global undo is later work. Linear: a global `$mod+z` undo. Check: reviewer.

**KB12** A tooltip holds only what KB6 names, and may add a second form of a name the row shows (FR10), a destination's description (FR1), a cut string's whole text (LR1) or the rest of a failure toast's note (TO1). Check: reviewer.

**KB15** A fact the screen shows nowhere else goes on the page, or in a popover a click opens, never only in a tooltip (KB12): touch screens and screen readers show no tooltip. Check: reviewer.

## Context menus (CX)

**CX5** A separator is a direct child of the menu's content, never at a group's edge. It draws only between two rows (a group counts as one), whatever a caller leaves out: never first, never last, once where two meet. A caller leaves out a group with no rows, label and all. Linear: one line between sections. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`.

**CX6** When one menu row leads with a marked element (CX8) or is a checkbox, every other row and each group label keeps the icon's room. The menu does this; a caller never pads a row. A checkbox row always keeps its check's room: an icon in it sits after the check. Linear: aligned menu labels. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`.

**CX8** A menu row marks its leading element (an icon, or an avatar, dot or image in its place), and only that, with `data-icon="inline-start"`, as on a Button. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`; reviewer for a leading element without the mark, and for an `inline-start` mark on anything but a row's leading element.

**CX9** The icon's room (CX6) fits a 16 px leading element, the size of an icon, so an avatar left at its default `size`, a dot or an image takes `size-4` or sits in a 16 px box. Check: reviewer for a marked leading element not 16 px wide.

**CX10** An unmarked leading element gives no room (CX6), and a mark elsewhere, such as on a trailing badge's icon, drops a plain row's room and gives it to every other row. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`; reviewer.

## The pointer (PT)

**PT1** Controls and in-app links keep the default cursor: no `cursor-pointer` on a button, a row, a menu item, a tab or an in-app link. Only a link that leaves the app shows the pointer, which the browser gives it: no class sets it. No preference turns pointers on. Linear: pointer on outside links. Check: the design-rule tests; `packages/ui/src/styles/styles.test.ts`.

**PT2** A control under 24 by 24 px grows its pointer target with a pseudo-element, never with a bigger glyph or box, so it looks the same. The controls: a 16 px checkbox, radio item or slider thumb, and cut text that is a button. Linear: none; WCAG 2.2 SC 2.5.8. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer on other pages.

**PT9** Every control's pointer target is at least 24 by 24 px (PT2), but for two: the search field's 16 px clear button, until its own fix, and a link inside a line of text, which keeps the text's size (WCAG 2.5.8's inline exception). Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**PT3** A PT2 target is a 24 px square on the control's centre (`after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2`). Cut text takes a 24 px band across its line instead, only as wide as the text. Never an inset on a bordered box: `after:-inset-1` on a 16 px box gives 22 px, inside the border. Check: `packages/ui/src/ui/checkbox.test.tsx`; `packages/ui/src/ui/radio-group.test.tsx`; `packages/ui/src/ui/slider.test.tsx`; `packages/ui/src/components/truncated-text/truncated-text.test.tsx`.

**PT4** A PT2 control is positioned, and neither it nor an ancestor clips its target: no `truncate` or `overflow-hidden` on the control, no `pr-0` on a table cell that holds one. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer for an ancestor that clips.

**PT5** No PT2 target overlaps another control's target; a control inside another overlaps it, except inside: a link with no `role`; a `role="link"` element or a tree row; a focusable element with no `role` and no `button`, `input`, `select`, `textarea` or `summary` tag; an element with none of those tags and role `row`, region, group or tab panel. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`.

**PT6** A control stacked above a row's stretched click area that is a pseudo-element (`::before`) does not overlap it (PT5), as ListRow's select box sits above its content's: the control takes the click (LR18, LR6). A range slider's two thumbs may overlap, as the thumbs themselves do: the thumb drawn on top takes the overlap. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**PT7** An option holds no control: its children are presentational (ARIA 1.2), and axe's `nested-interactive` rule fails an option that holds a focusable one. So a row that holds a select box takes another role, and an option that can be selected says so with `aria-selected`, not with a control. Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`.

## Empty and loading states (ES)

**ES1** An empty view shows, centred in the panel: a 32 px muted icon, a one-line title, one sentence that says why it is empty, and at most one action with its key. No illustration. Linear: empty views offer create. Pages: every list. Check: `packages/ui/src/blocks/states/states.test.tsx`; reviewer.

**ES2** A view whose filters match nothing says so ("No issues match these filters") and offers Clear filters. Linear: the filtered Inbox's empty state. Check: `src/features/inbox/empty-list.test.ts`; reviewer.

**ES3** An empty Inbox says the person is done ("You have no open asks") with no action. Check: reviewer.

**ES4** While data loads, a list shows still skeleton rows at the row height, with no shimmer, and a record shows its frame; never a spinner in the middle of the panel. `PageSkeleton`'s rows stand for a page not yet drawn and match no one list. Linear: views load in place. Check: MLS-14; INB-28; reviewer for row height.

**ES7** A skeleton shows only after about 200 ms. A wait inside a page uses `useSkeleton` (`src/loading/page-skeleton.tsx`): once shown, its skeleton stays until the wait ends, and about 300 ms in all when the wait ends sooner. One skeleton covers every wait before the page draws, so no blank comes between two skeletons. Check: `page-skeleton.test.tsx`; MLR-03; MLS-14; INB-28.

**ES8** A read that fails waits out the skeleton's hold (ES7) as an answer does. A page whose code fails to load shows its error at once. Check: INB-28; MLR-07.

**ES9** A page's code wait shows the outlet's `PageFallback`. React's own Suspense throttle holds it, so its skeleton, shown at 200 ms, may stand only about 100 ms. An issue page's code wait shows `IssuePageFallback` or `IssueFrameFallback` at once, as upstream does. Check: `page-skeleton.test.tsx`; reviewer for the issue page.

**ES5** On a filter, sort or search change, the rows stay until the new rows come; no skeleton shows. Put `placeholderData: keepPreviousData` only on query keys the fork owns, never on upstream's query options. Search waits about 250 ms after typing stops before it asks again. Linear: filtered lists keep their rows. Check: `src/features/inbox/list.test.tsx`; reviewer.

**ES10** On the Inbox list, search narrows the rows it already holds, and setting `?agent=` or `?section=needs-you` turns the threads read off and starts no new read (`useInboxList` in `src/data/inbox/list.ts`), so the rows stay (ES5). Check: reviewer.

**ES6** An empty section of a page is one line: its heading, and its add action in `muted-foreground` ("Add link"). Pages: every record and settings page. Check: reviewer.

## Error states (ER)

A failed read draws through `ReadFailure`; a failed list through its own state with `lineOf` and `useFailureFocus`, as the Inbox list does; a failed count beside a row through `CountRetry` (`packages/tl-dispatch/src/data/read-failure.tsx`, `packages/tl-dispatch/src/features/inbox/list-states.tsx`, `packages/tl-dispatch/src/shell/row-count.tsx`). A part that joins its reads' `Read` states ranks them with `failedTogether` (`packages/tl-dispatch/src/data/read-join.ts`), and `refusalOf` decides whether a failed read offers Retry (`packages/tl-dispatch/src/data/read.ts`). `useRead`, `useReadFailure`, `refreshFailureOf` and the retry policy `readRetry` use `refusalOf`; upstream's default retry (`APP_QUERY_DEFAULTS.retry`) decides the automatic retry of the rest.

**ER1** A failed read shows its error inside the part it fills: the panel, a section or the line under a bar. The sidebar, the header and the rest of the page stay. Linear: failed views keep the frame. Check: `src/shell/sidebar.test.tsx`; reviewer for a page's panel.

**ER2** The error says what failed ("Could not load machine logins.") and what to do: Retry, or nothing where nothing can help. Check: `read-failure.test.tsx`.

**ER3** A 400, a 403 or a 404 gets no Retry, a 400 even while a release rolls out. Every other failure keeps Retry: a 5xx, a 408, a 409, a 429, a dropped connection, a time-out, and the 404 the client answers once a route stays missing while a release rolls out. Check: `read-failure.test.tsx`; `read.test.tsx`.

**ER6** A failed refresh keeps the rows it shows. The retry policy never asks a refused read again by itself. A read keeps the failure it showed while the same query is asked again, however often it fails meanwhile; its Retry shows it is busy while the ask is out, held offline included. Check: `read-failure.test.tsx`; `read.test.tsx`; RVL-09; `src/shell/sidebar.test.tsx`; `src/features/inbox/list.test.tsx`.

**ER7** A read that failed before its part mounted, or before its part moved to it, loads until it answers again: its part shows no failure and no busy Retry meanwhile. Check: `read.test.tsx`; MLR-12; `src/shell/sidebar.test.tsx`.

**ER4** A 403 says the reader cannot see it. A 404 says it was not found; a 404 of the page's own read shows the not-found page. A 400 says only what could not load. When reads are refused differently, a 403 wins, then a 404. Linear: a missing issue's page. Check: `read-failure.test.tsx`; `read.test.tsx`; MLR-10; MLR-11; MLS-15; MLS-16; RVL-14.

**ER8** A refused count beside a row draws nothing, so Peek keeps its box. Check: `src/shell/sidebar.test.tsx`.

**ER9** A Retry answered by a refusal gives its focus to the alert, or to the title of a failed list such as the Inbox list, except where the refusal leaves no alert: the compact header's Inbox line, which a refusal removes, a refused count (ER8) and a not-found page. Check: `src/shell/compact-header.test.tsx`; `src/features/inbox/list-states.test.tsx`; `src/features/inbox/list.test.tsx`; `src/shell/sidebar.test.tsx`.

**ER5** When a read that can work again failed beside a refused one, Retry stays: it asks every read again, or, where a part joins its reads' `Read` states, every failed read that can work again, and it shows busy only while one of those is out. Check: `read-failure.test.tsx`; `src/features/inbox/list.test.tsx`.

## Toasts (TO)

**TO1** A toast is one line in the bottom-right status corner: an icon, the text, and at most one action. A failure's toast shows the first line of its note, and its tooltip the rest; a write that Dispatch may have made shows "It may have been made", and its tooltip the whole note. Check: `packages/ui/src/components/toast/toast.test.tsx`; `src/features/inbox/row-writes.test.tsx`; reviewer.

**TO6** A reversible write's toast offers Undo, and a toast about a moved or created record links to it. Linear: toasts with Undo and links. Check: `src/features/inbox/row-writes.test.tsx` for Undo; reviewer for links.

**TO2** Escape does not close a toast: the key belongs to the page under it. Check: `packages/ui/src/components/toast/toast.test.tsx`.

**TO3** A success or an info toast is `role="status"`; a failure is `role="alert"` and says what failed and what to do. Check: `packages/ui/src/components/toast/toast.test.tsx`; reviewer for the words.

**TO4** At most three toasts show at once; the oldest goes first. Check: `src/parts/toasts/toasts.test.tsx`.

**TO5** A toast closes after 5 s, or 8 s with an action, and stays while the pointer is on it. Linear: a hovered toast stays. Check: `src/parts/toasts/toasts.test.tsx`.

## Motion (MO)

**MO1** Row hover and highlight change with no transition, in and out. Linear: the hover with no fade-out. Check: the design-rule tests; reviewer for a row's hover and highlight.

**MO2** Motion is a fade of 150 to 200 ms, opacity only: `duration-popup` (150 ms) or `duration-modal` (200 ms), as TK5 says. An exit is a fade no longer than the entry. Check: `packages/ui/src/styles/styles.test.ts`; the design-rule tests.

**MO3** No stagger on lists, no blur, no move or scale when an overlay opens, no scale on press, no bounce, no pulse or shimmer. Linear: removed its pulsing animation. Check: the design-rule tests for a scale; reviewer for the rest.

**MO4** Every animation is `motion-safe:`, so the system's reduced-motion setting stops it. Linear: reduced motion follows the system. Check: the design-rule tests.

**MO5** A part that is in its first state when the page draws does not fade in: a fade runs only on a change the reader makes or sees happen. A peek or a dialog that the URL opens on load shows at once. Check: reviewer.

## Focus (FO)

**FO1** Focus shows as a 2 px `outline-focus` outline, on the control or its `::before`, only for keyboard focus (`focus-visible`), on every control, a dialog's first field included. A menu's rows, and a Select's or a Combobox's options, draw no outline: arrow keys move their highlight (`ITEM_CLASS`, `listItemClass`). Linear: drops it on quick-create. Check: the design-rule tests; `packages/tl-dispatch/e2e/accessibility.e2e.ts`.

**FO2** A focused row or scroll box draws its outline inside its box (`-outline-offset-2`), so the list or the frame around it does not clip it. Check: reviewer.

**FO3** Closing a menu, a picker, a dialog or a peek puts focus back on the control or row that opened it. Check: `packages/ui/src/ui/dropdown-menu.test.tsx`; `packages/ui/src/ui/popover.test.tsx`; `packages/ui/src/ui/dialog.test.tsx`; `packages/ui/src/ui/alert-dialog.test.tsx`; `packages/ui/src/ui/sheet.test.tsx`; reviewer for the rest.

**FO4** After an archive or a delete from a list, the highlight moves to the next row, else the previous one. Check: RVL-11; RVL-12; reviewer for the other lists.

**FO5** Back from a record to its list restores the highlight and the scroll position. Check: reviewer.

**FO6** The Tab order is the order of the page: no `tabIndex` above 0. Check: `bun run lint` (Biome's `noPositiveTabindex`).
