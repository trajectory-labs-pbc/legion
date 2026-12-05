---
name: adding-a-list-page
description: "Use when you add a page to packages/tl-dispatch that lists records in rows, or add a view, a filter, a grouping or an order to one: defineList, useListPage and ListPageView, with the Issues page as the worked example."
---

# Adding a list page

A list page is one declaration and a page file. The part `src/parts/list-page` draws the rest: the header, the Filter and Display menus, the chips, the notices, the loading, empty and failure states, the groups, the rows and the keys. The Issues page is the example to copy: `src/features/issues/list.tsx` and `src/features/issues/page.tsx`.

## The files of a list page

| File | Holds |
| --- | --- |
| `src/navigation/routes.ts` | The address: the search keys `view`, `group` and `order`, and one key for each filter. |
| `src/data/<page>/list.ts` | `use<Page>Source(address)`: the rows and `now` as one read, the context, and the refresh fault. |
| `src/features/<page>/list.tsx` | The declaration, `defineList<Row, Context>()({ ... })`. |
| `src/features/<page>/page.tsx` | `<ListPageView icon={...} page={useListPage(LIST)} />`, inside the page's flag. |
| `src/features/<page>/route.tsx` | The route file, as for any page (`.agents/skills/navigation/SKILL.md`). |

A new page also gets its flag in `src/stores/flags.ts` and its row in `src/app/routes.ts`.

## The declaration

| Field | Says |
| --- | --- |
| `route` | The address from `src/navigation/routes.ts`. |
| `useSource` | The data hook. Its `context` is what filters, groups and rows read beyond the row, such as the reader's login; it is the same object until one of its facts changes. |
| `rowKey`, `rowLink` | A row's key, and the `PageLink` a row opens. |
| `views` | Each view's label, its own filters (`{}` for none) and its grouping. The first is the view of an address that names none. |
| `home` | The view a bare address opens. |
| `filters` | One for each filter key of the route, in the picker's order: `valuesOf` a row, the `vocabulary` to pick from, each value's `valueLabel`, and which values are `known`. A value that is not known is named in the page's notice. |
| `groupings` | Each made with `groupedBy`, which takes the groups' `keys` in their order (`byName` for the alphabet), or `flat()` for no grouping. |
| `orders` | Each a label and a `compare`. The first is the default. |
| `row` | A function from a row and its scope to the `title` and `end` of a `ListRow`. It calls no hook. |
| `words` | The title, the noun and the empty and failure texts. |

`tsc` fails a declaration whose filters and route disagree, a view that names a filter or a grouping the list lacks, and a `home` that is no view.

## Rules

1. A page writes no URL parsing, no menu, no chip row, no state for loading, empty or failure, and no key binding. If the page needs one of these, the part is missing it: add it to `src/parts/list-page` for every list, with the second page that needs it.
2. The page file stays under 100 lines and the declaration under about 100. A row or a grouping that does not fit goes in a file beside it (`row.tsx`, `groups.tsx`).
3. The declaration imports data only through `src/data`, and a domain word (a status, a priority) lives there, not in the feature.
4. Every list shares the command contexts `list` and `list-bar` of `src/commands/app-catalog.ts`. Do not add a context for a page: two contexts of one scope cannot bind the same key.
5. The declaration states every field: none has a default. Do not add an optional field or a fallback value to the part; a view, a grouping or an order the list lacks throws, and the page's error boundary shows it.
6. The Inbox is not a declaration: its address and filters are upstream's. Do not move upstream's URL forms into `defineList`.

## Checks

- `bun run typecheck`, `bun run lint`, `bun run test` and `bun run check:parity` in `packages/tl-dispatch`.
- A test of the page draws it through its page component, as `src/features/issues/view.test.tsx` does, not through the part.
