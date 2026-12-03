# Theme tokens

The theme is a shadcn theme on CSS variables, in `packages/ui/src/styles/theme.css`. This file holds the rules for tokens (TK) and the table of each token's use.

## Rules (TK)

**TK1** Every colour, corner, shadow, row height, stroke, layer, fade length and the disabled look is a token of `packages/ui/src/styles/theme.css`. A page or a stylesheet names the token's utility (`bg-card`, `text-muted-foreground`, `border-border`, `outline-focus`) or its variable, never a literal: no `#hex`, `rgb()`, named colour or Tailwind palette class such as `bg-slate-100`. Check: the design-rule tests refuse a raw colour and a colour outside the tokens; `packages/ui`'s style test refuses them in the components.

**TK2** A token changes only in `packages/ui/src/styles/theme.css`, in the light block and in both dark blocks, with a value chosen for each scheme: never a dark value made from the light one by inversion or opacity. The same pull request updates this file and runs `packages/ui`'s tests. Check: `packages/ui`'s style test finds the two dark blocks equal and checks the contrast of each pair; (new) a style test that the dark blocks set each colour the light block sets; reviewer for a derived value and for this file.

**TK3** The theme is monochrome. Colour shows meaning only: the states and the destructive action of the Meaning table, the focus outline (FO1) and a chart's series. A meaning never shows by colour alone: an icon or a word goes with it. Check: the design-rule tests refuse a colour outside the tokens; reviewer for a colour with no meaning and for a colour alone.

**TK4** Never lower a text token's opacity: the contrast tests read the token, not the mix. Check: the design-rule tests refuse text at a reduced opacity.

**TK5** A layer or a fade's length names its token (`z-raised`, `z-overlay`, `duration-popup`, `duration-modal`, or `var()` of the theme's variable in a stylesheet), never a number (`z-50`, `duration-150`) and never the `transition` shorthand. Only `packages/ui/src/styles/theme.css` declares these variables, and only these names exist. Nothing else sets `--default-transition-duration`, so a `transition-*` class with no `duration-*` keeps Tailwind's 150 ms. The one exception is the drawer: while a finger drags it, `data-swiping:duration-0` stops its fade. The fade's curve is Tailwind's default. Check: `packages/ui`'s style test and the design-rule tests refuse a number, the shorthand, a name the theme does not declare, and a declaration or a reset of one of these variables outside the theme; `tests/design-rules.ts` lists each form its rule reads.

**TK6** A disabled control dims to `opacity-disabled`, under its disabled variant (`disabled:`, `data-disabled:`, ...). Its variant may also set `pointer-events-none` or `cursor-not-allowed`, and nothing else. The primary button also takes `bg-muted` and `text-muted-foreground` when disabled: at half opacity alone its fill reads brighter than the button beside it in dark. tl-dispatch's `repaint.css` gives upstream's disabled primary button the same muted pair, and keeps upstream's disabled pager button at full opacity with the faint text, so that its edge stays. Check: `packages/ui`'s style test.

**TK7** Every part merges classes with the `cn` of `packages/ui/src/lib/utils.ts`, never the `cn` package's own, which keeps both classes or drops the token. It knows the theme's token classes: a caller's class of the same group (`z-*`, `duration-*`, `opacity-*`, `rounded-*`, a shadow's size, a height) replaces the part's token class, and a shadow colour keeps the shadow. `packages/ui/README.md` ("Change it") has the steps after an alias changes. Check: `tests/layering.test.ts` refuses the `cn` package in the app; `packages/ui/src/test/cn.test.ts`.

## The fixed choices

- Monochrome, with colour for meaning only (TK3).
- Corners are steps of one `--radius` (SU6).
- Geist for text (`font-sans`) and Geist Mono for code values (`font-mono`); TY7 says which values are code.
- Focus is a 2 px outline in `--focus` (FO1).
- Text smoothing and wrapping come from the root and the recipes (TY11).
- Dark follows the operating system.

## Surfaces, from the back

| Token | Use |
| --- | --- |
| `background` | The frame: the window behind the content panel, the sidebar and its header. Also the panel of a sheet. |
| `sidebar` | The same colour as `background`, in light and in dark: the sidebar is part of the frame (FR2). |
| `card` | The content panel, where lists, boards and record views draw. |
| `secondary` | The highlighted row on the content panel, whether the pointer or the keyboard put it there. Also the hover of an outline or a ghost button. |
| `muted` | A selected row, a group header row, and a quiet fill such as a count chip or a code block. |
| `accent` | Hover inside a menu or a popover. Do not use it on the content panel. |
| `sidebar-accent` | The current row in the sidebar. The hovered row is `sidebar-accent/50`, so hover and current differ. The current row keeps its weight, so its label does not change width. |
| `popover` | A menu, popover, combobox, tooltip, hover card, command menu or toast, and the panel of a dialog, an alert dialog or a drawer (SU5). |
| `field` | The inside of an input. |
| `scrim` | The backdrop of a modal overlay (`scrimClass`), and the cover over a modal while a nested modal is open (`coveredClass`); both in `packages/ui/src/lib/overlay-styles.ts`. |

The steps from `card` to `secondary`, `muted` and `background` are small on purpose: a step separates, a border outlines.

## Lines

| Token | Use |
| --- | --- |
| `border` | Dividers, the content panel's edge, an overlay's edge, the line under a table's header. |
| `input` | The edge of a control: input, select, checkbox, outline button. It reaches 3:1 on the page, a card and `muted`. |
| `sidebar-border` | The sidebar's dividers. |

## Layers, fades and the disabled look

Each value is a variable on `:root`; the class names it.

| Token | Class | Use |
| --- | --- | --- |
| `--layer-raised` (10) | `z-raised` | Over the content beside it: a sticky header, a focused segment, a list's scroll arrow, a list row's left edge (its leading part and select box), a list's selection bar. |
| `--layer-overlay` (50) | `z-overlay` | Over the page: every floating layer, every modal and its scrim, the status corner (where toasts go), the skip link. |
| `--duration-popup` (150 ms) | `duration-popup` | The fade of every floating layer (SU1) and the toast (`popupMotion`). |
| `--duration-modal` (200 ms) | `duration-modal` | The fade of every modal (a dialog, an alert dialog, a sheet or a drawer) and its scrim (`modalPopupMotion`), and of the peek (IV3). |
| `--disabled-opacity` (50%) | `opacity-disabled` | A disabled control, under its disabled variant (`disabled:`, `data-disabled:`, ...). |

## Text

| Token | Use |
| --- | --- |
| `foreground` | Titles, body text, values. |
| `muted-foreground` | Metadata: ids, dates, counts, descriptions, placeholder text, a property's label. |
| `track` | Never text: a glyph's unfilled part, a priority's unfilled bars, a neutral bar's faint second value. It stays 4.5:1 or more from `foreground` and 1.8:1 or more on the page, a card, a popover and each row fill (`secondary`, `muted`, `accent`). |
| `primary-foreground`, `destructive-foreground` | Text on a primary or destructive fill. |

## Meaning

| Tokens | Meaning |
| --- | --- |
| `primary` | The one primary action of a view: near black in light, near white in dark. |
| `destructive`, `destructive-foreground` | The button that does a destructive action: a confirm's Delete or Revoke. The row button that opens the confirm is an outline button. |
| `danger`, `danger-tint`, `danger-border`, `danger-faint` | A failed state: a failed check, a refused write, an error. |
| `warning`, `warning-tint`, `warning-border` | A state that waits on a person: an open ask, a blocked item. |
| `success`, `success-tint`, `success-border`, `success-faint` | A passed state: a passed check, a merged or deployed change. |
| `chart-1` to `chart-5` | Chart series, in this order. A chart of one series with no verdict draws its bars in `faint-foreground` instead: `chart-1` is the foreground, louder than the status colours in both themes, and `chart-2` is louder than them in light. |

Use the `*-tint` fill and the `*-border` line together for a whole block of a state, such as an error banner. Use the plain token for an icon or a short label. A chart's second value behind its bar takes `*-faint`, which reaches 1.8:1 on each row fill and from the plain token; a neutral second value takes `track`.

## Type recipes

TY4 sets type from these recipes. Each recipe's classes are in `packages/ui/src/lib/typography.ts`. TY1 gives the heights, TY2 the spacing and CP13 the icon sizes.

| Recipe | Use |
| --- | --- |
| Heading `page` | A record's title on its own page. |
| Heading `section` | A section of a record or a settings page. |
| Heading `group` | A list's title in the header, a group header row. |
| Heading `label` | A property's label, a menu section label. |
| `textVariants` `body` | Rows, body text, controls. |
| `textVariants` `caption` | Metadata in a row, a hint under a field. |
| `textVariants` `figure` | A metric's large number: 16 px, weight 600, tabular figures. |
