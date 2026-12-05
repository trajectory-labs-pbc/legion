# Components and values

The components live in `packages/ui` (`@legion/ui`): shadcn components on Base UI, on this theme. A part is a component of `packages/ui` or of the app.

## Components (CP)

A part that `shadcn add` wrote keeps shadcn's props.

**CP1** Search `packages/ui/src` (`ui/`, `components/` and `blocks/`) before you write markup for a control, an overlay, a list part, a layout part or a value. Use the part as it is. Check: reviewer.

**CP2** A part's look comes from its `variant` and `size` props, and a type part's also from `tone` and `weight` (`Text`). A new part declares them with `cva`, never as a boolean prop (`isPrimary`, `compact`). Check: reviewer.

**CP14** A caller's `className` sets only layout: margin, width, flex, grid, and the height of a part that is not a control. It never sets a control's height, which its `size` gives, nor a colour, a radius, a border or a shadow. Check: the design-rule tests; reviewer for the rest.

**CP3** Never write a `<button>` or a `<select>` in tl-dispatch, except as the element that a part's `render` prop draws. Never write a hand-built dialog, menu or tooltip, or a `div` with a click handler. Check: `bun run lint` (`noStaticElementInteractions`); the design-rule tests; reviewer for a hand-built overlay.

**CP15** An action is a `Button`, a move to a page is a `PageLink`, and a link that leaves the app is an `<a>`. Check: reviewer.

**CP4** Add a part to `packages/ui` when it renders from props alone (no query, no router, no command store, no app state) and it is a control, an overlay, a layout part or a value. Check: `packages/ui/tests/tiers.test.ts`; reviewer.

**CP16** The props of a `packages/ui` part hold no domain word: it takes a kind or a level, never an issue status, and one folder of `src/parts` maps the domain value to its props. Check: reviewer.

**CP17** Put a new `packages/ui` part in its tier (`packages/ui/tests/tiers.md`), add it with `shadcn add` or write it in the same style, give it a test file beside it, and run the package's `registry` script, which writes the root `registry.json`. Check: `packages/ui/tests/tiers.test.ts`; `packages/ui/scripts/registry.test.ts`; reviewer for the test file.

**CP5** A part that reads data, the router or the command store stays in tl-dispatch: in its feature's folder, or in `src/parts/<name>/` once two features use it. Check: `packages/ui/tests/tiers.test.ts`; reviewer for the folder.

**CP6** Fix a `packages/ui` part in `packages/ui`. Never copy it into tl-dispatch to change it. Check: reviewer.

**CP7** The parts of `packages/ui` follow every rule of this skill. Check: `packages/ui/src/styles/styles.test.ts`; the design-rule tests; reviewer for the rest.

**CP8** A part with regions takes them as sub-parts (`Card`, `CardHeader`, `CardContent`) or as `ReactNode` slots (`action`), never as a bag of strings and flags (`title`, `showAction`). Check: reviewer.

**CP9** A part that draws one element merges its props onto the caller's element with Base UI's `render` prop (`useRender`), as `Text` does, and adds no wrapper element. Check: reviewer.

**CP10** Every part sets `data-slot` on its root, and each sub-part sets its own. CSS, tests and the command layer select a part by it. Check: reviewer.

**CP11** A part with state is controlled (`value` or `open`, with its `on…Change`) or uncontrolled (`default…`). It keeps nothing in the browser's storage: the app keeps what lasts, in `src/stores`. Check: the design-rule tests.

**CP12** Each form that submits, each dialog with an action and each ask body has exactly one filled button, of variant `default` or `destructive`. Every other button there takes another variant, and a view has no second filled button. A dialog with no action has none. Check: reviewer.

**CP13** Icons come from `lucide-react` alone. A glyph it lacks is a part of `packages/ui` with the same stroke (`--icon-stroke`), as `StateGlyph` and `BarsGlyph` are. In a control an icon is `size-3`, `size-3.5` or `size-4`; SP1 sizes the status and priority glyphs and ES1 the icon of an empty view. One row holds one icon size. Check: reviewer.

**CP19** An icon is named by what it means (`FilterIcon`, `RemoveIcon`), never by what it draws. A missing meaning goes in the icon module of the code that draws it (CP20); shadcn's files in `packages/ui/src/ui/` keep shadcn's glyphs. Check: reviewer.

**CP20** A part or a block of `packages/ui` takes its icons from `packages/ui/src/lib/icons.ts`, and tl-dispatch from `src/commands/icons.ts`, the one file of the app that imports `lucide-react`. Check: Biome refuses a `lucide-react` import, or one of its subpaths, elsewhere in `packages/ui/src`, and the layering test's `library-owners` row elsewhere in tl-dispatch.

## Values (VA)

A value is a part that shows one datum as text: a time, a count, a duration, an id.

**VA1** A datum shows through a value part of `packages/ui`, which owns its format and its missing case. Each use of `Intl`, and each call of `toLocaleString`, `toLocaleDateString`, `toLocaleTimeString`, `toDateString`, `toTimeString` or `toUTCString`, is in `packages/ui/src/lib/format.ts`. A machine format, such as `toISOString` for a `dateTime` attribute, may stand elsewhere. Check: the design-rule tests; reviewer for other text made by hand.

**VA2** A missing value draws the missing case of its value part. A page never writes a dash, an empty string, "None" or "N/A" for one. IV6 gives an editable property's empty case. Check: reviewer.

**VA4** In a table, a number aligns right and text aligns left. TY7 gives the number its tabular figures, and its label keeps the text's figures. Check: reviewer.

**VA5** A copy to the clipboard goes through one helper in `src/browser`, which shows the copy's toast (KB5) and says so when the browser refuses the clipboard. Check: the design-rule tests refuse the clipboard outside `src/browser`; `src/features/inbox/row-keys.test.tsx` for the refusal.