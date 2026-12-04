# Components and values

The components live in `packages/ui` (`@legion/ui`): shadcn components on Base UI, on this theme. A part is a component of `packages/ui` or of the app.

## Components (CP)

A part that `shadcn add` wrote keeps shadcn's props.

**CP1** Search `packages/ui/src` (`ui/`, `components/` and `blocks/`) before you write markup for a control, an overlay, a list part, a layout part or a value. Use the part as it is. Check: reviewer.

**CP2** A part's look comes from its `variant` and `size` props, and a type part's also from `tone` and `weight` (`Text`). A new part declares them with `cva`, never as a boolean prop (`isPrimary`, `compact`). A caller's `className` sets only layout: margin, width, flex, grid, and the height of a part that is not a control. It never sets a control's height, which its `size` gives, nor a colour, a radius, a border or a shadow. Check: the design-rule tests refuse each height class on a control of `packages/ui` (`Button`, `Input`, `SelectTrigger` and the others that `UI_CONTROL` in `tests/design-rules.ts` lists); reviewer for a boolean look prop and for a `className` that sets more than layout.

**CP3** Never write a `<button>` or a `<select>` in tl-dispatch, except as the element that a part's `render` prop draws. Never write a hand-built dialog, menu or tooltip, or a `div` with a click handler. An action is a `Button`, a move to a page is a `PageLink`, and a link that leaves the app is an `<a>`. Check: `bun run lint` refuses a handler on a static element (Biome's `noStaticElementInteractions`); the design-rule tests refuse a `<button>` or a `<select>`; reviewer for a hand-built overlay.

**CP4** Add a part to `packages/ui` when it renders from props alone (no query, no router, no command store, no app state) and it is a control, an overlay, a layout part or a value. Its props hold no domain word: it takes a kind or a level, never an issue status, and one folder of `src/parts` maps the domain value to its props. Put it in its tier (`packages/ui/tests/tiers.md`), add it with `shadcn add` or write it in the same style, give it a test file beside it, and run the package's `registry` script, which writes the root `registry.json`. Check: `packages/ui/tests/tiers.test.ts` refuses an import of the app, or of a library that is not a peer dependency such as the router or a data library (`nothing-outside-the-package`); reviewer for a domain word in a prop.

**CP5** A part that reads data, the router or the command store stays in tl-dispatch: in its feature's folder, or in `src/parts/<name>/` once two features use it. Check: CP4's tier test; reviewer for the folder.

**CP6** Fix a `packages/ui` part in `packages/ui`. Never copy it into tl-dispatch to change it. Check: reviewer.

**CP7** The parts of `packages/ui` follow every rule of this skill. Check: `packages/ui/src/styles/styles.test.ts` holds SU1 and MO2 there; the design-rule tests apply their rules for `packages/ui` (`uiRules` in `tests/design-rules.test.ts`); reviewer for the rest.

**CP8** A part with regions takes them as sub-parts (`Card`, `CardHeader`, `CardContent`) or as `ReactNode` slots (`action`), never as a bag of strings and flags (`title`, `showAction`). Check: reviewer.

**CP9** A part that draws one element merges its props onto the caller's element with Base UI's `render` prop (`useRender`), as `Text` does, and adds no wrapper element. Check: reviewer.

**CP10** Every part sets `data-slot` on its root, and each sub-part sets its own. CSS, tests and the command layer select a part by it. Check: (new) a `packages/ui` test that renders each part and finds the slot; reviewer.

**CP11** A part with state is controlled (`value` or `open`, with its `on…Change`) or uncontrolled (`default…`). It keeps nothing in the browser's storage: the app keeps what lasts, in `src/stores`. Check: the design-rule tests refuse the browser's storage in `packages/ui`.

**CP12** Each form that submits, each dialog with an action and each ask body has exactly one filled button, of variant `default` or `destructive`, and that button shows its key with `Kbd`. Use `PrimaryAction`. Every other button there takes another variant, and a view has no second filled button. A dialog with no action has none. Check: (new) `expectOnePrimary`, which the test setup calls before it removes each rendered tree; reviewer for a view.

**CP13** Icons come from `lucide-react` alone. A glyph it lacks is a part of `packages/ui` with the same stroke (`--icon-stroke`), as `StateGlyph` and `BarsGlyph` are. In a control an icon is `size-3`, `size-3.5` or `size-4`; SP1 sizes the status and priority glyphs and ES1 the icon of an empty view. One row holds one icon size. An icon is named by what it means (`FilterIcon`, `RemoveIcon`), never by what it draws: a part or a block of `packages/ui` takes it from `packages/ui/src/lib/icons.ts`, and tl-dispatch from `src/commands/icons.ts`, the one file of the app that imports `lucide-react`. shadcn's files in `packages/ui/src/ui/` keep shadcn's glyphs. Add a missing meaning to the module of the code that draws it. Check: (new) a layering row that refuses any other icon package; Biome refuses a `lucide-react` import, or one of its subpaths, elsewhere in `packages/ui/src`, and the layering test's `library-owners` row elsewhere in tl-dispatch; reviewer for the sizes.

## Values (VA)

A value is a part that shows one datum as text: a time, a count, a duration, an id.

**VA1** A datum shows through a value part of `packages/ui`, which owns its format and its missing case. Each use of `Intl`, and each call of `toLocaleString`, `toLocaleDateString`, `toLocaleTimeString`, `toDateString`, `toTimeString` or `toUTCString`, is in `packages/ui/src/lib/format.ts`. A machine format, such as `toISOString` for a `dateTime` attribute, may stand elsewhere. Check: the design-rule tests refuse each of those calls outside that file; reviewer for other text that a part makes by hand from a date or a number.

**VA2** A missing value draws the missing case of its value part. A page never writes a dash, an empty string, "None" or "N/A" for one. IV6 gives an editable property's empty case. Check: (new) a design-rule test for a dash, "None" or "N/A" written as a value; reviewer.

**VA3** One line of metadata separates its values with a middle dot that one part draws. A page never writes `" · "` by hand. A document's title is not a line of metadata. Check: (new) a design-rule test, once the part exists; reviewer.

**VA4** In a table, a number aligns right and text aligns left. TY7 gives the number its tabular figures, and its label keeps the text's figures. Check: reviewer.

**VA5** A copy to the clipboard goes through one helper in `src/browser`, built with the first copy command, which shows the copy's toast (KB5) and says so when the browser refuses the clipboard. Check: the design-rule tests refuse the clipboard outside `src/browser`.
