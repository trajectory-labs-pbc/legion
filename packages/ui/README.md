# @legion/ui

React components on [Base UI](https://base-ui.com), styled with Tailwind CSS 4, in
[shadcn's monorepo layout](https://ui.shadcn.com/docs/monorepo), with a `components.json`. The
sources are in three tiers:

- `src/ui`: shadcn's components, and the heading and modal surface beside them, one file each.
- `src/components`: the parts this package adds. `value/` holds the parts that draw one datum
  (a count, a time) and `indicator/` the marks of one state, one file each; every other part is a
  folder, imported through its `index.ts`.
- `src/blocks`: the parts with words of their own, such as the shortcuts sheet, a folder each.
  Each is a `registry:block`, which a project installs among its components and edits.

`src/lib` holds the helpers, `src/styles` the stylesheets and `src/test` the test helpers. A file
of a folder imports the folder's other files relatively, and never the folder's own `index.ts`.
`tests/tiers.md` gives each rule of the tiers and the questions that place a new file, and
`tests/tiers.test.ts` checks every file against them.

## Use it from a package in this repository

The package installs on its own, outside the root workspaces, and links React and the test tools
from the root install (`bun scripts/link-root-packages.ts <package directory>`, which another
package can run on its own directory). `@base-ui/react`, `class-variance-authority`, `cn` and
`lucide-react` are peer dependencies and also dev dependencies, so `packages/ui/node_modules` has
its own copy of each. An app that imports the package from source must dedupe these packages
(Vite `resolve.dedupe`) and check that its build has one copy of each.

```css
@import "@legion/ui/globals.css";
```

`globals.css` is the whole entry: Tailwind, the theme, the dark variant and the base rules. An
app that already has a Tailwind entry and base rules of its own imports `theme.css` alone: the
fonts, the tokens and the components' sources. Dark then follows the OS setting, and the app
gives the components their edge and focus colours, which the base rules set on every element.

```tsx
import { Button } from "@legion/ui/ui/button";
import { ShortcutsSheet } from "@legion/ui/blocks/shortcuts-sheet";
```

## Add the components to another project

The root `registry.json` is a shadcn GitHub registry. Its items point at this package's sources,
so `shadcn add` copies them as they are here:

```sh
bunx --bun shadcn@4.23.0 add --yes <owner>/<repo>/theme#<ref>
bunx --bun shadcn@4.23.0 add <owner>/<repo>/font-geist#<ref> <owner>/<repo>/font-geist-mono#<ref>
bunx --bun shadcn@4.23.0 add <owner>/<repo>/button#<ref> <owner>/<repo>/dialog#<ref>
```

shadcn asks before a theme item replaces CSS variables; `--yes` answers it.

Each component item lists every file it imports and has no `registryDependencies`. shadcn does
not pass an item's `#<ref>` on to its dependencies: a dependency with no tag or commit of its own
installs from the default branch, not from the ref you asked for. When you update the components,
add the theme again at the same ref: a component can name a token that an older theme lacks.

An item installs in its tier's folder: a shadcn component in the `ui` alias, a value or an indicator
in `components/value/` or `components/indicator/`, a part in `components/<name>/` and a block in
`components/blocks/<name>/`, each folder with its `index.ts`. A project that installed an item
before the tiers (a block in `components/<name>.tsx`, a value or a part in the `ui` alias) gets a
second copy at the new place: remove the old file and point its imports at the new one. shadcn
writes an import of a folder as an import of the folder's main file (`components/text/text`), not
of its `index.ts`.

An item whose parts merge classes also copies `lib/cn-tables.ts`, the tables `cn` reads. They hold
class names as data, so add `@source not "<path to your lib>/cn-tables.ts";` to the app's
stylesheet, or Tailwind draws those classes too. The tables are compiled from this package's theme:
an app that adds or renames a token alias in its own theme compiles them again from that theme, as
`scripts/cn-tables.ts` does here (the registry does not carry the script).

## Change it

- `bun run test`, `bun run typecheck` and `bun run lint` check the package.
- After you change a component's imports or the stylesheet, run `bun run registry` to rewrite
  `registry.json`. A test fails while the file differs from what the script writes.
- `bun run registry:validate` runs `shadcn registry validate` on it. A test runs the same check.
- After you add or rename a token alias in `src/styles/theme.css`'s `@theme` blocks (a layer, a
  fade, the disabled look, a corner, a shadow or a row height), run `bun run cn-tables`. It
  compiles the theme's token classes into `src/lib/cn-tables.ts`, which `cn` (`src/lib/utils.ts`)
  reads, so a caller's class of the same group replaces a part's token class.
  `src/test/cn.test.ts` fails until you run it. Any other alias fails it too, naming the alias,
  as the test cannot check how `cn` reads its classes. For such an alias:
  - when something reads it, no part draws a class or variant Tailwind names after it, and each
    reader still reads it from `:root` (aliases, `h-10` for `--spacing`): put it on `:root`, as
    `theme.css` does `--layer-raised` and `--radius` (no part draws plain `rounded`;
    `styles.test.ts` refuses its 0.25rem corner);
  - when a part draws a class or variant Tailwind names after it (`rounded` for `--radius`,
    `shadow`, `opacity`, `blur`, `z` for `--z-index`, `text-caption` or a breakpoint's variant):
    name it `--<namespace>-<name>`, with that namespace in `GROUPS` (`cn.test.ts`) and
    `NAMESPACES` (`scripts/cn-tables.ts`), as on `:root` the class or variant draws Tailwind's
    default or nothing, and the guard misses the alias;
  - when nothing reads it: remove it.

  A default, a colour and a font family pass, as `cn` reads them without the theme. The guard
  does not check a colour's or a font family's name. Name no colour or font family like another
  value of a class it draws, such as a size (`text-lg`), a width (`border-2`), an alignment
  (`text-center`), a side (`border-x`), a style (`border-solid`), a keyword (`outline-none`,
  `bg-cover`), a weight (`font-bold`) or a stretch (`font-stretch-condensed`): `cn` reads the
  class as that value, keeps it beside a colour or family, and lets a caller's value of that
  kind replace it. The theme's `--color-popover` matches the `shadow-popover` token; Tailwind and
  `cn` both read `shadow-popover` as the shadow, so it is safe.
- Every style is a token of `src/styles/theme.css`, and the components name the token, so one
  edit there restyles every part that draws it: the colours (light in `:root`, dark in `.dark` and
  in the `prefers-color-scheme: dark` block, which must match; a `.light` class on the root keeps
  light when the OS is dark), the corners (steps of the one `--radius`, and `--radius-badge` for a
  badge), the two shadows (`shadow-popover`, `shadow-dialog`, in the scheme's `--shadow-tint`),
  the edge width (`--border-width`, which every `border` class draws), the table row (`h-row`,
  which a record's property row also takes), a small control (`h-control-sm`), a list row of one
  line (`h-list-row-1`, 36 px, which a group header also takes) and of two lines (`h-list-row-2`,
  56 px), and the icon stroke (`--icon-stroke`). The style test holds these four heights and no other.
  The theme also names the two layers (`z-raised`, `z-overlay`), the two fade lengths
  (`duration-popup`, `duration-modal`) and the disabled look (`opacity-disabled`).
- `src/styles/styles.test.ts` compiles the stylesheet with Tailwind over the package's sources and
  checks the CSS it generates: no shadow but the theme's two and the 1px inset edge, opacity fades
  of 150 to 200 ms only, layers and fade lengths named by the tokens the theme declares on
  `:root`, a disabled look of `opacity-disabled` (and the primary button's muted pair), no pointer
  cursor, no arbitrary properties, one set of dark values, text smoothed once on the root, no
  `text-wrap*` property but `text-wrap-style`, and corners from the theme. `--radius` is one
  length, each step is `--radius` times 0.5 to 1.5, and the only other radius is `rounded-full`,
  which a source check allows on seven parts only: the radio item and its dot, the switch and its
  thumb, the slider thumb, the avatar and the avatar group's count. A list row draws its focus
  outline inside itself, as a scroll container does, so its list does not clip it; every other
  part draws it 2 px outside. It also checks the contrast of each text colour on each surface the
  components draw it on, of the focus outline and the field and state edges, of a priority's track
  against its filled bars and each row fill, of a bar's faint second value against its bar and
  each row fill, and of a neutral bar against its track, on the card and beside the status
  colours, which it stays quieter than. Last, it checks that each heading and text recipe sets its
  wrap class and no `whitespace-*` class, and keeps every class beside `truncate`.
