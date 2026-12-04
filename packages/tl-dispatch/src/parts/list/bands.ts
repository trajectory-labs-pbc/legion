import { useState } from "react";

/** The rows a page of a group holds, as in upstream's Inbox. */
const PAGE = 50;

/** A group of rows; one with no label has no header and never folds. */
export interface BandGroup<Row> {
  key: string;
  label: string | undefined;
  rows: readonly Row[];
}

/** A group as the list draws it, past its fold and its paging. */
export interface ListBand<Row> {
  group: BandGroup<Row>;
  /** Whether the group's rows show; a folded group still draws the rows `keepWhenFolded` keeps. */
  open: boolean;
  drawn: readonly Row[];
  /** The rows Show more holds back. */
  held: number;
}

/** A list's groups as drawn, and the reader's moves on them. */
export interface ListBands<Row> {
  bands: readonly ListBand<Row>[];
  toggleFold: (key: string) => void;
  showMore: (key: string) => void;
  /** Opens a group the reader folded, for a link into it. */
  openFoldedBand: (key: string) => void;
}

/** The folded groups' keys and the toggle of one, from wherever the page keeps them. */
export type Folds = readonly [ReadonlySet<string>, (key: string) => void];

/** The rows a group draws on its first `pages` pages, and how many of the rest
 *  wait behind Show more. */
export function pageOfRows<Row>(
  rows: readonly Row[],
  pages: number
): { drawn: readonly Row[]; held: number } {
  const drawn = rows.slice(0, pages * PAGE);
  return { drawn, held: rows.length - drawn.length };
}

/** How many rows the next Show more draws: a page, or the rest. */
export const nextPageSize = (held: number) => Math.min(held, PAGE);

/**
 * The groups as drawn: each open group shows its pages, and a
 * folded group shows only the rows `keepWhenFolded` keeps.
 */
export function useListBands<Row>(
  groups: readonly BandGroup<Row>[],
  {
    folds: [folded, toggleFold],
    keepWhenFolded = () => false,
  }: { folds: Folds; keepWhenFolded?: (row: Row) => boolean }
): ListBands<Row> {
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));
  const bands = groups.map((group): ListBand<Row> => {
    const open = !folded.has(group.key) || group.label === undefined;
    const { drawn, held } = open
      ? pageOfRows(group.rows, pages.get(group.key) ?? 1)
      : { drawn: group.rows.filter(keepWhenFolded), held: 0 };
    return { group, open, drawn, held };
  });
  const openFoldedBand = (key: string) => {
    if (folded.has(key)) toggleFold(key);
  };
  return { bands, toggleFold, showMore, openFoldedBand };
}
