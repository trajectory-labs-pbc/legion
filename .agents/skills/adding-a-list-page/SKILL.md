---
name: adding-a-list-page
description: "Use when you add a page to packages/tl-dispatch that lists records in rows, or add a view, a filter, a grouping or an order to one: defineList, useListRoute, useListPage and ListPageView, with the Issues page as the worked example."
---

# Adding a list page

A list page is one declaration and a page file. The part `src/parts/list-page` draws the rest: the header, the Filter and Display menus, the chips, the notices, the loading, empty and failure states, the groups, the rows and the keys. The Issues page is the example to copy: `src/features/issues/list.tsx` and `src/features/issues/page.tsx`.

## The files of a list page

| File | Holds |
| --- | --- |
| `src/navigation/routes.ts` | The address: the search keys `view`, `group` and `order`, and one key for each filter. |
| `src/data/<page>/list.ts` | `use<Page>Source(input)`: the rows and `now` as one read, the context, and the refresh fault. |
| `src/features/<page>/list.tsx` | The declaration, `defineList<Row, Context>()({ ... })`. |
| `src/features/<page>/page.tsx` | The three lines of the page, inside the page's flag. |
| `src/features/<page>/route.tsx` | The route file, as for any page (`.agents/skills/navigation/SKILL.md`). |

A new page also gets its flag in `src/stores/flags.ts` and its row in `src/app/routes.ts`.

## The page

```tsx
const route = useListRoute(ISSUES);
const source = useIssuesSource({ byPins: route.chosen("pinned").length > 0 });
return <ListPageView icon={<IssuesIcon />} page={useListPage(ISSUES, route, source)} />;
```

`useListRoute` reads the address and writes it. The page calls its own data hook, and gives it what the read depends on (a boolean, the values `route.chosen` gives for a filter, a key of `route.resolved`), never the address. The source's `context` is what filters, groups and rows read beyond the row, such as the reader's login; it is the same object until one of its facts changes.

## The declaration

| Field | Says |
| --- | --- |
| `route` | The address from `src/navigation/routes.ts`. |
| `rowKey`, `rowLink` | A row's key, and the `PageLink` a row opens. |
| `views` | Each view's label, its own filters (`{}` for none) and its grouping. The first is the view of an address that names none. |
| `home` | The view a bare address opens. |
| `filters` | One for each filter key of the route, in the picker's order: `valuesOf` a row, the `vocabulary` to pick from, each value's `valueLabel`, and which values are `known`. A value that is not known is named in the page's notice. |
| `groupings` | Each made with `groupedBy`, which takes the groups' `keys` in their order (`byName` for the alphabet), or `flat()` for no grouping. |
| `orders` | Each a label and a `compare`. The first is the default. |
| `row` | A function from a row and its scope to the `title` and `end` of a `ListRow`. It calls no hook. |
| `words` | The title, the noun and the empty and failure texts. |

`tsc` fails a declaration whose filters and route disagree, a view that names a filter or a grouping the list lacks, a `home` that is no view, a `row` that reads a grouping the list lacks, and `route.chosen` of a filter the list lacks.

## Rules

1. A page writes no URL parsing, no menu, no chip row, no state for loading, empty or failure, and no key binding. If the page needs one of these, the part is missing it: add it to `src/parts/list-page` for every list, with the second page that needs it.
2. The page file stays under 100 lines and the declaration under about 100. A row or a grouping that does not fit goes in a file beside it (`row.tsx`, `groups.tsx`).
3. The declaration imports data only through `src/data`, and a domain word (a status, a priority) lives there, not in the feature.
4. Every list shares the command contexts `list` and `list-bar` of `src/commands/app-catalog.ts`. Do not add a context for a page: two contexts of one scope cannot bind the same key.
5. The declaration states every field: none has a default. Do not add an optional field or a fallback value to the part: a key the list lacks fails `tsc`.
6. The Inbox is not a declaration: its address and filters are upstream's. Do not move upstream's URL forms into `defineList`.

## Checks

- `bun run typecheck`, `bun run lint`, `bun run test` and `bun run check:parity` in `packages/tl-dispatch`.
- A test of the page draws it through its page component, as `src/features/issues/view.test.tsx` does, not through the part.
- A test of the declaration through the part's functions goes under `tests/`, as `tests/issues-address.test.ts` does: the part's index gives only what a page needs.
