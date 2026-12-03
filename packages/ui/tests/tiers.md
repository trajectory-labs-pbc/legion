# The UI package's tiers

`src/` has three tiers, lowest first:

1. `ui/`: the files `shadcn add` writes, and `heading` and `modal-surface-context`, which they import.
   One flat folder.

2. `components/`: the parts this package adds.
   A part that shows one value is a file in `components/value/` or `components/indicator/`.
   Every other part is a folder `components/<name>/` with an `index.ts`.

3. `blocks/`: the layouts with words of their own, which a consumer installs and edits.
   Each block is a folder `blocks/<name>/` with an `index.ts`.

`lib/` holds the helpers, `styles/` the stylesheets and `test/` what the tests share; none of them is a tier.

`scripts/tiers.ts` holds the rules below.
`tiers.test.ts` checks every file of `src/` against them, and the registry script refuses a tree that breaks one.
They read the files git sees there: the tracked ones, and the untracked ones no ignore rule excludes, so a tool's cache or an editor's swap file is not the package's.
A link is one file, and the tiers and `lib/` hold none, so a link is refused wherever it points.
Each heading names its rule as the test and the script report it.
`package.json`'s `imports` says which folders are flat and which hold one folder for each part, so the rules read the layout from it.

## Where a new file goes

Ask these questions in order, and stop at the first yes.

1. Did `shadcn add` write it, or does a file of `ui/` import it?
   Put it in `ui/`, and add its name to `UI_FILES` in `scripts/tiers.ts`.

2. Is it a helper with no markup (a hook, a class-name function, a formatter)?
   Put it in `lib/`.

3. Does it hold words a consumer changes, or lay out several parts on one screen?
   It is a block: put it in `blocks/<name>/`, with `index.ts` (`export * from "./<name>";`).

4. Does it show one value and nothing else?
   Does a shape or a colour of it have a meaning (a level, a state, a warning)?
   If it does, put it in `components/indicator/`; if not, in `components/value/`.

5. Otherwise it is a part: put it in `components/<name>/`, with `index.ts`.

A file that only one folder uses goes in that folder, beside the file that imports it.

## Each file where a tier puts it (`placement`)

The top of `src/` holds `ui/`, `components/`, `blocks/`, `lib/`, `styles/` and `test/`, and nothing else.
The tiers and `lib/` hold scripts and nothing else: a flat folder holds files with its kind's extension and no folder, and `components/` and `blocks/` hold folders and no loose file.
The registry makes an item only from a file or a folder its layout names, so a file anywhere else is installed by nobody.

## `ui/` holds only the files it names (`ui-files`)

`ui/` is shadcn's tier: a consumer who runs `shadcn add` gets the same file.
A part the fork wrote does not go there, so `UI_FILES` names each file, and a new one is a choice someone makes in review.
The test also refuses a name in `UI_FILES` whose file is gone.

## Every import names a file (`imports-resolve`)

An import of `#registry/legion/...`, or a relative import into `src/`, names a file there.
`#registry/legion/...` resolves through `package.json`'s `imports`, as Bun and shadcn resolve it, so it names a flat file or a folder's `index.ts`, never a folder's other file.

## A tier imports its own tier or a lower one (`own-tier-or-lower`)

A block may import a part and a file of `ui/`; a part may import a file of `ui/`; nothing imports upward.
This keeps each item installable with only the items below it.

## Helpers import no tier (`helpers-import-no-tier`)

Every tier may import `lib/`, so `lib/` and `styles/` import no tier: an item that uses a helper then gets no part with it.
A test of a helper may draw a part to check it.

## Only tests import test code (`only-tests-import-test`)

`test/` holds what the tests share, and a `.test` file is a test.
The registry ships neither, so a source file that imports one, by a relative path or by its registry name, breaks at the consumer.

## Nothing outside the package (`nothing-outside-the-package`)

A source imports no file outside `src/`, and of libraries only the package's peer dependencies.
The registry lists each one an item imports as its dependency, except React, which the consumer brings.
A part gets its data from its props; the app owns where data comes from.
A test may import any library and the package's scripts, which sit beside `src/`.
No file imports the package by its own name (`@legion/ui/...`), which would pass by these rules.

## Another file only through its registry name (`through-the-index`)

A source imports a file of another folder, or another flat file, by its `#registry/legion/...` name, never by a relative path.
shadcn rewrites those names to the consumer's aliases, and a relative path between two items breaks once they install apart.
A folder's registry name is its `index.ts`, so the folder's other files can change without a change to any file that uses it.
A test may import relatively, but into another folder only through its `index.ts`.

## Never your own folder's index (`no-own-index`)

A file of a folder imports its siblings directly (`./row`), never `./index` or the folder's own `#registry/legion/...` name.
That import makes a cycle through the index, and a module that reads an export before it is defined.
A test of the folder may import its `index.ts`.

## One `index.ts`, at a folder's root (`one-index-at-the-root`)

Each folder of `components/` and `blocks/` has an `index.ts` at its root, which the registry and other folders enter by.
No other file of the tiers or of `lib/` is named `index`: not in a flat folder, not in a folder inside a folder, and not as `index.tsx`.

## One name for each item (`one-name-per-item`)

`shadcn add` installs an item by its name alone, so no two files or folders of the tiers share one.
A value `count` and a block `count` would make two items called `count`.

## No cycles in one top folder (`no-cycles`)

Two parts, two blocks, a part and a value, or two helpers of `lib/`, never import each other, directly or through a third.
Either one of them belongs a tier higher, or what they share goes in a unit of its own.
A test's imports make no cycle, since no item ships a test.
