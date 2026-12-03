# The UI package's tiers

`src/` has three tiers, lowest first:

1. `ui/`: the files `shadcn add` writes, and `heading` and `modal-surface-context`, which they import.
   One flat folder.

2. `components/`: the parts.
   A part that shows one value is a file in `components/value/` or `components/indicator/`.
   Every other part is a folder `components/<name>/` with an `index.ts`.

3. `blocks/`: the layouts with words of their own, which a consumer installs and edits.
   Each block is a folder `blocks/<name>/` with an `index.ts`.

`lib/` and `styles/` are outside the tiers, and so is `test/`, the helpers of the tests.

`tiers.test.ts` checks every file of `src/` against the rules below, and `tiers.ts` holds them.
Each heading names its rule as the test reports it.

## Where a new file goes

Ask these questions in order, and stop at the first yes.

1. Did `shadcn add` write it, or does a file of `ui/` import it?
   Put it in `ui/`, and add its name to `UI_FILES` in `tiers.ts`.

2. Is it a helper with no markup (a hook, a class-name function, a formatter)?
   Put it in `lib/`.

3. Does it hold words a consumer changes, or lay out several parts on one screen?
   It is a block: put it in `blocks/<name>/`, with `index.ts` (`export * from "./<name>";`).

4. Does it show one value and nothing else?
   Does a shape or a colour of it have a meaning (a level, a state, a warning)?
   If it does, put it in `components/indicator/`; if not, in `components/value/`.

5. Otherwise it is a part: put it in `components/<name>/`, with `index.ts`.

A file that only one folder uses goes in that folder, beside the file that imports it.

## Only the tiers and their helpers at the top (`top-folders`)

The top of `src/` holds `ui/`, `components/`, `blocks/`, `lib/`, `styles/` and `test/`, and nothing else.
The registry script makes items only from these folders, so a file anywhere else is installed by nobody.

## `ui/` holds only the files it names (`ui-files`)

`ui/` is shadcn's tier: a consumer who runs `shadcn add` gets the same file.
A part the fork wrote does not go there, so `UI_FILES` names each file, and a new one is a choice someone makes in review.

## Every import names a file (`imports-resolve`)

An import of `#registry/legion/...` or a relative import names a file of the package.
`#registry/legion/...` resolves through `package.json`'s `imports`, as Bun and shadcn resolve it.

## A tier imports its own tier or a lower one (`own-tier-or-lower`)

A block may import a part and a file of `ui/`; a part may import a file of `ui/`; nothing imports upward.
This keeps each item installable with only the items below it.

## Helpers import no tier (`helpers-import-no-tier`)

Every tier may import `lib/` and `styles/`, so they depend on no tier, and an item that uses a helper gets no part with it.
A test of a helper may draw a part to check it.

## Only tests import `test/` (`only-tests-import-test`)

`test/` holds what the tests share.
The registry does not ship it, so a source file that imports it breaks at the consumer.

## Nothing outside the package (`nothing-outside-the-package`)

A file imports no file outside `src/`, and none of the app's libraries: TanStack, the router, zustand, the wire contracts or the app's `@/` alias.
A part gets its data from its props; the app owns where data comes from.
A test may import the package's scripts, which sit beside `src/`.

## Into a folder only through its index (`through-the-index`)

Another folder's `index.ts` is the only file of that folder you import.
The folder's other files can then change without a change to any file that uses it.

## Never your own folder's index (`no-own-index`)

A file of a folder imports its siblings directly (`./row`), never `./index` or the folder's own `#registry/legion/...` name.
That import makes a cycle through the index, and a module that reads an export before it is defined.

## An `index.ts` only at a folder's root (`index-only-at-the-root`)

Each folder of `components/` and `blocks/` has one `index.ts`, at its root.
`ui/`, `components/value/` and `components/indicator/` are flat and have none, and a folder inside a folder has none.

## No cycles between the folders of one tier (`no-cycles`)

Two parts, or two blocks, never import each other, directly or through a third.
Either one of them belongs a tier higher, or what they share is a part of its own.
