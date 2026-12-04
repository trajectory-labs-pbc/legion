# Surfaces, density and type

The tokens are in `tokens.md`.

## Surfaces (SU)

**SU1** A surface at rest has no shadow: a control, a row, a card, a panel, a toast. Surfaces at rest separate by a background step or a 1 px border; a 1 px inset edge (`inset-ring`) counts as a border. Linear: surfaces stepped in lightness. Check: the design-rule tests; `packages/ui/src/styles/styles.test.ts`; reviewer for a shadow at rest.

**SU9** A floating layer (menu, popover, select, combobox, tooltip, hover card) takes `shadow-popover`, and a dialog, an alert dialog or a drawer takes `shadow-dialog`: the two shadow tokens of `packages/ui/src/styles/theme.css`, in the scheme's `--shadow-tint`. SU5 gives a modal its scrim. Linear: soft shadows under floating layers. Check: the design-rule tests; `packages/ui/src/styles/styles.test.ts`.

**SU2** No coloured stripe on the left of a card, a row or a block (`border-l-*` with a colour). In the app, a left border with no colour is a stripe too, as its edge takes the text's colour. A state shows by its glyph and word. Upstream draws such stripes; a rebuilt page draws none. Check: the design-rule tests.

**SU3** A list item is a row, never a card. A card (a `border-border` box on `bg-card`) holds only a group of settings, a summary block or a board card. Never a card in a card. Linear: lists, settings. Pages: agents, priorities, settings. Check: reviewer.

**SU4** No divider between rows of a list or a table. A 1 px `border-border` line separates the header from the content, the properties panel from the main column, and one section from the next. Elsewhere a line goes only where spacing alone does not separate two parts. Linear: the 2026 refresh's separators. Check: reviewer.

**SU5** A floating surface (menu, popover, combobox, tooltip, hover card, command menu, toast) is `bg-popover` with a 1 px `border-border` edge. A modal (dialog, alert dialog, sheet, drawer) has `bg-scrim/50` behind it. Its panel is `bg-popover`; a sheet's panel is `bg-background` (tokens.md). Check: `packages/ui/src/ui/nested-overlays.test.tsx`; reviewer.

**SU6** Corners are steps of one `--radius` (8 px): `rounded-sm` 4, `rounded-md` 6, `rounded-lg` 8 and `rounded-xl` 12 px, and `rounded-badge` for a badge. One edit of `--radius` changes every corner. Only a dot or an avatar is round (`rounded-full` with a numeric `size-N`); `packages/ui/README.md` lists the round parts in the components. Linear: small radii. Check: the design-rule tests; `packages/ui/src/styles/styles.test.ts`.

**SU7** Each kind of task has one surface. A record opens as its page (IV1). A create form is a dialog, and IE4 gives its keys. A question before a costly write is an `AlertDialog` (IE8). Settings are a page. Linear: the issue view and create dialog. Check: reviewer.

**SU11** Picking or filtering one value is a popover or a menu, which never holds a form of more than one field with a submit button. Check: reviewer.

**SU8** Nested corners are concentric: the inner corner's radius is the outer radius less the padding between the two edges, rounded to the theme's nearest step (SU6). Check: reviewer.

## Density (TY1 to TY3, TY16 to TY18)

**TY1** Heights: list row 36 px (`h-list-row-1`), or 56 px with two lines (`h-list-row-2`, LR1), never a third; table or property row 32 px (`h-row`); navigation row 28 px (`h-nav-row`, `NavRow`); small control 28 px (`h-control-sm`); bar 44 px (`h-bar`): page or record header, sidebar name row, compact header, filter row, selection bar. Linear: density. Check: `packages/ui/src/styles/styles.test.ts`; the design-rule tests.

**TY16** A header's control is small (`size="sm"`, 28 px) and a form control takes the default size (32 px). The controls of one row have one height, and a control height is one of the steps of `CONTROL_HEIGHTS` in `packages/tl-dispatch/tests/control-scale.ts`. On a coarse pointer every control reaches 44 px (`TOUCH_MIN_HEIGHT`). Check: the design-rule tests; reviewer for one row.

**TY17** Every control's pointer target is at least 24 by 24 px (PT2), with three exceptions: a cut-text band is only as wide as its text, the search field's 16 px clear button stays 16 px until its own fix, and a link inside a line of text keeps the text's size (WCAG 2.5.8's inline exception). Check: `packages/tl-dispatch/e2e/accessibility.e2e.ts`; reviewer.

**TY2** Each margin, padding, gap and space is a step of the spacing scale, never an arbitrary value (`mt-[13px]`), except a safe-area inset (`pb-[env(safe-area-inset-bottom)]`): a value off the scale changes the design, not the scale. Check: the design-rule tests.

**TY18** Spacing inside a row is 8 px between parts and 12 px at each end. A page's padding is 0 for a list (rows reach the panel's edges) and 24 px for a record's main column. A card's padding is 16 px. Linear: the issue list. Check: reviewer.

**TY3** Show the most work per screen: a list shows its rows from the top of the panel, with no hero block, summary cards or tall empty bodies above them. Linear: the issue list. Pages: agents, priorities, delivery. Check: reviewer.

## Type (TY4 to TY15, TY19)

**TY4** Type comes only from `SurfaceTitle`, `Heading`, `Text` and `textVariants`; `tokens.md` lists the recipes. A part that draws its own element passes `textVariants(...)` to its `className`. A page has no raw `text-*`, `font-*`, `leading-*` or `tracking-*` class, an arbitrary one (`text-[13px]`, `font-[550]`) included. `font-mono` is the code face (TY7), not a size, so it is allowed. Check: the design-rule tests.

**TY19** Body text and rows are 14 px, metadata is 12 px, a metric's figure is 16 px and a record's title is 20 px. Linear: no published app size. Check: reviewer.

**TY5** Weights: 400 for body text, 500 for a row's title and a label, 600 for a heading and a metric's figure. No 700. Linear: Inter and Inter Display. Check: reviewer.

**TY6** No uppercase labels and no wide tracking: no `uppercase`, `lowercase` or `tracking-*` class. A section label is sentence case at `Heading size="label"`. Linear: sentence-case sidebar section titles. Check: the design-rule tests.

**TY7** Ids, counts, times and numbers in columns use tabular figures (`tabular-nums`). An issue key is in the text face, `muted-foreground`. Geist Mono is for code values only: a commit hash, a branch, a path, a command. Linear: issue ids in the row. Check: reviewer.

**TY8** A label is a noun or a verb with its object, in sentence case: "Create issue", "Status", "Copy link". No full sentence in a sidebar row, a menu row, a button or a palette row. Check: reviewer.

**TY10** The text under a dialog's or a sheet's title says only what the title does not. A question's body starts with what the action does; an id the reader needs comes after, in a sentence, never as an opening fragment. A sheet whose title says it all has no line under it. Linear: confirm dialogs. Check: `src/features/machine-login/machine-logins.test.tsx`; `src/commands/shortcuts-sheet.test.tsx`; reviewer.

**TY11** Text is antialiased once, on the root (`html` in `packages/ui/src/styles/theme.css`'s base layer). The type recipes set the wrap: `wrap-balance` for a heading, `wrap-pretty` for body text. A page sets no `text-wrap*` property and no font smoothing, in a class, a style or a stylesheet; it sets the wrap mode with `whitespace-*` or `truncate`. Check: the design-rule tests; `packages/ui/src/styles/styles.test.ts`.

**TY21** The root's smoothing (TY11) draws upstream's pages in the shell too. `wrap-balance` and `wrap-pretty` set only `text-wrap-style`, so a `truncate` beside them still holds. Check: `packages/ui/src/styles/styles.test.ts`.

**TY12** A heading's rank comes from where it is, never from a prop or a tag: `Heading` takes it from the `HeadingSection` around it. A page writes no `h1` to `h6` element. Check: the design-rule tests; `packages/ui/src/ui/heading.test.tsx`; reviewer for the ranks.

**TY20** On a page, `SurfaceTitle` is the one `h1` and `Heading` starts at `h2`; inside an overlay, `OverlayOutline` makes the title an `h2` and the first `Heading` an `h3`. Check: `packages/ui/src/ui/heading.test.tsx`; reviewer.

**TY13** A `Text` is one run of text: it never lays out parts (`flex`, `grid`) and never holds a block. A box that lays out parts sets its type as TY4 says. Check: the design-rule tests; reviewer for a block inside one.

**TY15** A string in a row, a cell, a chip or a header is bounded: one line ends with `truncate` (with `min-w-0` on its flex parent), and more lines end with `line-clamp-*`. Body text wraps, and a long word in it wraps with `wrap-anywhere`; no text uses `break-all`. Text never overflows its box. Check: the design-rule tests; reviewer.
