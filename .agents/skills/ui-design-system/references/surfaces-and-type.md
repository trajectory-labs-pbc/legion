# Surfaces, density and type

The tokens are in `tokens.md`.

## Surfaces (SU)

**SU1** A surface at rest has no shadow: a control, a row, a card, a panel, a toast. A floating layer (menu, popover, select, combobox, tooltip, hover card) takes `shadow-popover`, and a dialog, an alert dialog or a drawer takes `shadow-dialog`: two tokens of `packages/ui/src/styles/theme.css`, in the scheme's `--shadow-tint`. Surfaces at rest separate by a background step or a 1 px border. A modal overlay adds the scrim. Linear: surfaces that step in lightness, with a soft shadow under floating layers. Pages: all. Check: the design-rule tests refuse a Tailwind shadow class (`shadow-sm`) and any shadow but a theme token; `packages/ui`'s style test refuses any shadow but the theme's two and the 1 px inset edge in the components; reviewer for a shadow on a surface at rest.

**SU2** No coloured stripe on the left of a card, a row or a block (`border-l-2`, `border-l-4` with a colour). A state shows by its glyph and its word. Only a column divider draws `border-l`; a quote in reading text is `muted-foreground` text with `pl-4` and no line. Upstream draws such stripes; a rebuilt page draws none. Pages: all. Check: the design-rule tests refuse a coloured left edge, and a `border-l-N` or `border-s-N` width other than 0 in tl-dispatch and `packages/ui`, whatever its colour.

**SU3** A list item is a row, never a card. A card (a `border-border` box on `bg-card`) holds only a group of settings, a summary block, a board card or the message page that stands in for the app (sign-in, connection error); never a table. Never a card in a card. The app has three block forms and no other: a card is `rounded-lg border p-4`; a quiet block (a quoted reply) is `bg-muted rounded-md p-3`, no border; a choice list (an ask's options) is rows in a `p-1` box with no dividers, each option highlighting in the shape of GP5: `bg-secondary` under the pointer, and `bg-row-selected` once picked, under the pointer too. Linear: lists, settings. Pages: agents, priorities, settings. Check: reviewer.

**SU4** No divider between rows of a list or a table. A 1 px `border-border` line separates the header from the content, the properties panel from the main column, and one section from the next. A table in a chat turn's Markdown is the one exception: a hairline runs between its rows, as a chat app sets one (`src/markdown.css`). Linear: the 2026 refresh's fewer separators. Check: reviewer.

**SU5** A floating surface (menu, popover, combobox, tooltip, hover card, command menu, toast) is `bg-popover` with a 1 px `border-border` edge. A modal (dialog, alert dialog, drawer) is `bg-popover` with `bg-scrim/50` behind it. Check: the components' tests in `packages/ui`; reviewer.

**SU6** Corners are steps of one `--radius` (8 px): `rounded-sm` 4, `rounded-md` 6, `rounded-lg` 8 and `rounded-xl` 12 px, and `rounded-badge` for a badge. One edit of `--radius` changes every corner. Only a dot or an avatar is round, and a two-line row's disc (`ListRowDisc`, LR2), which takes an avatar's place and shape. So is a chat composer's Send, a 28 px disc (`size-7 rounded-full`), as Linear's agent panel draws its Send. `packages/ui/README.md` lists the parts that are round in the components. Linear: round corners at small radii. Check: the design-rule radius tests.

## Density (TY1 to TY3)

**TY1** Heights: a list row 36 px (`h-list-row-1`), and 56 px with two lines on the Inbox and Answered by you (`h-list-row-2`), a sidebar row 28 px, a property row 32 px, the view header 44 px, a header control 28 px (`size="sm"`), a form control 32 px (the default). On a coarse pointer every control reaches 44 px. Linear: list and sidebar density. Check: the control-height test; reviewer for rows.

**TY2** Spacing inside a row is 8 px between parts (`gap-2`). A row's ends take `px-row-pad`, and `ListRow` holds itself `mx-inset` in from its column's edges, so a group header's band between rows can still reach them (GP2). Check: reviewer.

**TY3** Show the most work per screen: a list shows its rows from the top of the panel, with no hero block, summary cards or tall empty bodies above them. Delivery and Pipeline are dashboards, not list pages: metric cards first, then lists; this rule applies to list pages. Linear: the issue list. Pages: agents, priorities. Check: reviewer.

## Spacing (GP)

**GP1** Spacing comes from one scale: the steps `0`, `0.5`, `1`, `1.5`, `2`, `3`, `4`, `6` and `8` (0, 2, 4, 6, 8, 12, 16, 24 and 32 px), and the layout tokens of GP2. No other step (`2.5`, `5`, `10`, `12`, `32`) and no arbitrary value. A margin may be `auto`. Inside `packages/ui/src/components` a control's own padding may use `2.5`, and a sheet's padding may keep clear of the device's safe area (`env(safe-area-inset-*)`); nothing else may. The room a page keeps clear of a part upstream fixes beside or under it (its rail, its folded margin sheet) is that part's size, not a step: it lives in `frame.css`, keyed on a `data-*` attribute, with the part named. Pages: all. Check: the design-rule tests refuse a padding, margin, gap or space class off the scale in tl-dispatch, in `packages/ui/src/blocks` and in `packages/ui/src/components`.

**GP2** Three tokens place every part of a page, and each is a `--spacing-*` token of `packages/ui/src/styles/theme.css`.
`gutter` is the distance from the content panel's edge to the first text or glyph of a line: 24 px, and 16 px below 768 px.
`inset` holds a list's rows, the sidebar's rows and a pane's rows in from the edge of their column: 8 px, and 4 px below 768 px.
`row-pad` is a row's own padding at each end: `gutter` minus `inset`, 16 px and 12 px.
So a view header (`px-gutter`), a filter row, a group header's label, a list row's text (`mx-inset` and `px-row-pad`, both inside `ListRow`), a record's main column, a peek and a reading pane all start their text at the same x. Pages: all. Check: `packages/ui`'s style test holds `row-pad` to `gutter` minus `inset`; the prototype tour's browser test measures the x of the header's first visible label, the first group header's label and the first row's text at 1440 and 390 px.
A line that starts with a padded control (a tab, a breadcrumb link, a ghost button) pulls the control left by its own padding (`-ml-2`), so its label, not its fill, is on the gutter.
A table's text starts and ends on its column's padding like a row's: in `packages/ui/src/components/table.tsx` the first cell of each row has no left padding and the last no right padding, and the cells between keep their control padding (`px-2.5`). Check: `packages/ui`'s table test.
A list inside a padded column cancels the padding (`listOutset`); where its rows sit, on a record's measure or across a pane, is IV2's. `PropertiesPanel` is such a list: a `Property` takes `mx-inset px-row-pad`, and the panel has no side padding.
The sidebar has its own gutter of 16 px: `p-inset` on its surface and `px-2` in a row. Its rows are 2 px apart, its sections 16 px apart, and a section's heading sits 4 px above its rows.

**GP3** Every list draws through `ListView`, grouped or not. `ListView` wraps the rows of each group, and of a list with no groups, in one `py-1` block, so a row's fill (GP5) never touches a band, the header's line or the panel's foot. No page puts `py-1` on a scroller. A group's band is sticky at the scroller's top, and the first band sits flush under the header's line. Linear: the Inbox. Pages: every list. Check: the list-view test; the design rule `scrollerPadding`; reviewer.

**GP4** The vertical rhythm has three steps: 24 px (`gap-6`) between the sections of a page or a pane, 12 px (`gap-3`) between a section's heading and its body, and 8 px (`gap-2`) between the items of a stack. A record's main column and a pane take `py-6`. A card's padding is 16 px (`p-4`). Pages: all. Check: reviewer.

**GP5** Every highlight has one shape: a row the pointer or the keys highlight, a selected row, the current sidebar row, a menu entry and a palette option are each a `rounded-md` (6 px) fill inside their column's inset, never a fill from edge to edge. A group header's band (LR7) and a table's row are not highlights and reach the edges. The fill is the row's full height, with no ring and no border. In an overlay the highlight is `accent` with the 1 px inset ring of `highlightClass`; on the page it is the fill alone; both are `rounded-md`. Inside a row, a part drawn over the row's fill (an avatar's badge ring) takes the row's current fill, never a fixed colour. A line that opens a part (a tool call in a conversation) shows the pointer the same way: a `rounded-md` `bg-secondary` fill, pulled out by its padding so its text keeps its edge, never a text colour its parts already set. Linear: the Inbox and the sidebar. Pages: all. Check: `ListRow`'s test; `packages/ui/src/components/trace.test.tsx`; reviewer.

## Type (TY4 to TY9)

**TY4** Type comes only from `SurfaceTitle`, `Heading` and `textVariants`; `tokens.md` lists the recipes. No raw `text-*`, `font-*`, `leading-*` or `tracking-*` class in a page. Body and rows are 14 px; metadata is 12 px; a metric's figure is 16 px; a record's title is 20 px. Linear publishes no app text size (its site uses 13 and 15 px); this app keeps the 14/12 scale. Check: a design-rule test fails on a raw size, weight, `leading-*` or `tracking-*` class outside `packages/ui`, an arbitrary size or weight (`text-[13px]`, `font-[550]`) included. `font-mono` is the code face (`tokens.md`), not a size, so the test allows it.

**TY5** Weights: 400 for body text, 500 for a row's title and a label, 600 for a heading and a metric's figure. No 700. Linear: Inter, with Inter Display for headings. Check: reviewer.

**TY6** No uppercase labels and no wide tracking. A section label is sentence case at `Heading size="label"`. Linear: the sidebar's small, muted, sentence-case section titles. Check: the TY4 design-rule test also fails on `uppercase`, `lowercase` and every `tracking-*` class.

**TY7** Ids, counts, times and numbers in columns use tabular figures (`tabular-nums`). An issue key is in the text face, `muted-foreground`. Geist Mono is for code values only: a commit hash, a branch, a path, a command. Linear: issue ids in the row. Check: reviewer.

**TY8** A label is a noun or a verb with its object, in sentence case: "Create issue", "Status", "Copy link". No full sentence in a sidebar row, a menu row, a button or a palette row. Check: reviewer.

**TY9** Reading text is the `reading` recipe of `packages/ui/src/lib/typography.ts` (`Markdown size="reading"`): a 16 px body, headings at 20, 16 and 14 px, so no heading in a body is larger than its record's title. Reading text is what a person reads as a document: a spec and a spec's opening in a peek, a description, a document, and an ask's question. A chat's turns, in the conversation and in a peek, and a message in a list or a pane are `compact`, the 14 px of the text around them. The measure is `max-w-180`, set once by the text box (IV2), never by the text's own stylesheet. A code block is `bg-muted`. `src/markdown.css` names tokens only. Check: reviewer; the design-rule tests for the stylesheet's literals.
