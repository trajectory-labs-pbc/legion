# Surfaces, density and type

The tokens are in `tokens.md`.

## Surfaces (SU)

**SU1** A surface at rest has no shadow: a control, a row, a card, a panel, a toast. A floating layer (menu, popover, select, combobox, tooltip, hover card) takes `shadow-popover`, and a dialog, an alert dialog or a drawer takes `shadow-dialog`: two tokens of `packages/ui/src/styles/theme.css`, in the scheme's `--shadow-tint`. Surfaces at rest separate by a background step or a 1 px border. A modal overlay adds the scrim. Linear: surfaces that step in lightness, with a soft shadow under floating layers. Pages: all. Check: the design-rule tests refuse a Tailwind shadow class (`shadow-sm`) and any shadow but a theme token; `packages/ui`'s style test refuses any shadow but the theme's two and the 1 px inset edge in the components; reviewer for a shadow on a surface at rest.

**SU2** No coloured stripe on the left of a card, a row or a block (`border-l-2`, `border-l-4` with a colour). A state shows by its glyph and its word. Upstream draws such stripes; a rebuilt page draws none. Pages: all. Check: the design-rule tests of the app and of `packages/ui` (`packages/ui/tests/design-rules.test.ts`) refuse a left border width (`border-l-*`, `border-s-*`, `border-x-*`, or `border-left` in a stylesheet) beside a colour other than a neutral border; in the app, one with no colour too, as its edge takes the text's.

**SU3** A list item is a row, never a card. A card (a `border-border` box on `bg-card`) holds only a group of settings, a summary block or a board card. Never a card in a card. Linear: lists, settings. Pages: agents, priorities, settings. Check: reviewer.

**SU4** No divider between rows of a list or a table. A 1 px `border-border` line separates the header from the content, the properties panel from the main column, and one section from the next. Elsewhere a line goes only where spacing alone does not separate two parts. Linear: the 2026 refresh's fewer separators. Check: reviewer.

**SU5** A floating surface (menu, popover, combobox, tooltip, hover card, command menu, toast) is `bg-popover` with a 1 px `border-border` edge. A modal (dialog, alert dialog, sheet, drawer) has `bg-scrim/50` behind it. Its panel is `bg-popover`; a sheet's panel is `bg-background` (tokens.md). Check: the components' tests in `packages/ui`; reviewer.

**SU6** Corners are steps of one `--radius` (8 px): `rounded-sm` 4, `rounded-md` 6, `rounded-lg` 8 and `rounded-xl` 12 px, and `rounded-badge` for a badge. One edit of `--radius` changes every corner. Only a dot or an avatar is round. `packages/ui/README.md` lists the parts that are round in the components. Linear: round corners at small radii. Check: the design-rule tests refuse a radius outside the theme and a round element that is not a dot or an avatar (`rounded-full` with a numeric `size-N`).

**SU7** Each kind of task has one surface. A record opens as its page, and on a list as the peek (IV3). A create form is a dialog, and IE4 gives its keys. A question before a costly write is an `AlertDialog` (IE5). Picking or filtering one value is a popover or a menu, which never holds a form of more than one field with a submit button. A record's actions are its context menu and its `⋯` menu (CX1). Search and the app's commands are the command menu (KB1). The result of an action is a toast (TO1). Settings are a page. On a phone the `⋯` menu opens as a bottom sheet (CX4). Linear: the issue view, peek, create dialog and command menu. Pages: all. Check: reviewer.

**SU8** Nested corners are concentric: the inner corner's radius is the outer radius less the padding between the two edges, rounded to the theme's nearest step (SU6). Check: reviewer.

## Density (TY1 to TY3)

**TY1** Heights: a list row 36 px (`h-list-row-1`), and 56 px with two lines on the Inbox and Answered by you (`h-list-row-2`), a sidebar row 28 px, a property row 32 px, the view header 44 px, a header control 28 px (`size="sm"`), a form control 32 px (the default). There is no third list row height. The controls of one row have one height, and a control height is one of the steps of `CONTROL_HEIGHTS` in `packages/ui/src/test/control-scale.ts`. On a coarse pointer every control reaches 44 px (`TOUCH_MIN_HEIGHT`). Every control's pointer target is at least 24 by 24 px (PT2). Three exceptions: a cut-text band is only as wide as its text, the search field's 16 px clear button stays 16 px until its own fix, and a link inside a line of text keeps the text's size (WCAG 2.5.8's inline exception). Linear: list and sidebar density. Pages: every view the fork draws, not an upstream view the app shows. Check: the design-rule tests read `CONTROL_HEIGHTS` and refuse any other control height, and any height class on a part of a list row other than the row tokens; the PT2 checks; reviewer for rows.

**TY2** Spacing inside a row is 8 px between parts and 12 px at each end. A page's padding is 0 for a list (rows reach the panel's edges) and 24 px for a record's main column. A card's padding is 16 px. Each margin, padding, gap and space is a step of the spacing scale, never an arbitrary value (`mt-[13px]`), except a safe-area inset (`pb-[env(safe-area-inset-bottom)]`): a value off the scale changes the design, not the scale. Linear: the issue list. Check: the design-rule tests refuse an arbitrary margin, padding, gap or space in each string of the app's scripts; reviewer for the sizes.

**TY3** Show the most work per screen: a list shows its rows from the top of the panel, with no hero block, summary cards or tall empty bodies above them. Linear: the issue list. Pages: agents, priorities, delivery. Check: reviewer.

## Type (TY4 to TY15)

**TY4** Type comes only from `SurfaceTitle`, `Heading`, `Text` and `textVariants`; `tokens.md` lists the recipes. A part that draws its own element passes `textVariants(...)` to its `className`. No raw `text-*`, `font-*`, `leading-*` or `tracking-*` class in a page. Body and rows are 14 px; metadata is 12 px; a metric's figure is 16 px; a record's title is 20 px. Linear publishes no app text size (its site uses 13 and 15 px); this app keeps the 14/12 scale. Check: a design-rule test fails on a raw size, weight, `leading-*` or `tracking-*` class outside `packages/ui`, an arbitrary size or weight (`text-[13px]`, `font-[550]`) included. `font-mono` is the code face (`tokens.md`), not a size, so the test allows it.

**TY5** Weights: 400 for body text, 500 for a row's title and a label, 600 for a heading and a metric's figure. No 700. Linear: Inter, with Inter Display for headings. Check: reviewer.

**TY6** No uppercase labels and no wide tracking. A section label is sentence case at `Heading size="label"`. Linear: the sidebar's small, muted, sentence-case section titles. Check: the TY4 design-rule test also fails on `uppercase`, `lowercase` and every `tracking-*` class.

**TY7** Ids, counts, times and numbers in columns use tabular figures (`tabular-nums`). An issue key is in the text face, `muted-foreground`. Geist Mono is for code values only: a commit hash, a branch, a path, a command. Linear: issue ids in the row. Check: reviewer.

**TY8** A label is a noun or a verb with its object, in sentence case: "Create issue", "Status", "Copy link". No full sentence in a sidebar row, a menu row, a button or a palette row. Check: reviewer.

**TY10** The text under a dialog's or a sheet's title says only what the title does not. A question's body starts with what the action does; an id the reader needs comes after, in a sentence, never as an opening fragment. A sheet whose title says it all has no line under it. Linear: a confirm dialog states the consequence. Check: the revoke question's tests and the shortcuts sheet tests hold today's cases; reviewer.

**TY11** Text is antialiased once, on the root (`html` in the base layer of `packages/ui/src/styles/theme.css`), which also draws upstream's pages in the shell that way. The type recipes set the wrap with `wrap-balance` (a heading) and `wrap-pretty` (body text), which set only `text-wrap-style`, so a `truncate` beside them still holds. A page sets no `text-wrap*` property and no font smoothing, in a class, a style or a stylesheet, and sets the wrap mode with `whitespace-*` or `truncate`. Check: the design-rule tests refuse each; `packages/ui`'s style test holds the root and the recipes.

**TY12** A heading's rank comes from where it is, never from a prop or a tag. On a page, `SurfaceTitle` is the one `h1` and `Heading` starts at `h2`; inside an overlay, `OverlayOutline` makes the title an `h2` and the first `Heading` an `h3`. `Heading` takes its rank from the `HeadingSection` around it. A page writes no `h1` to `h6` element. Check: the design-rule tests refuse an `h1` to `h6` element in the app and in `packages/ui`; reviewer for the ranks.

**TY13** A `Text` is one run of text: it never lays out parts (`flex`, `grid`) and never holds a block. A box that lays out parts sets its type as TY4 says. Check: the design-rule tests refuse a `flex` or `grid` class on a `Text`; reviewer for a block inside one.

**TY15** A string in a row, a cell, a chip or a header is bounded: one line ends with `truncate` (with `min-w-0` on its flex parent), and more lines end with `line-clamp-*`. Body text wraps, and a long word in it wraps with `wrap-anywhere`; no text uses `break-all`. Text never overflows its box. A list or a record is checked with a 60-character name, a three-line value and twelve items where it lists items. Check: the design-rule tests refuse `break-all`; (new) a browser test that draws each rebuilt page with those values; reviewer.
