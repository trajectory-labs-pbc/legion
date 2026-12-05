import { type ReactNode, useState } from "react";

/** The rows a page of a group holds, unless the list's owner gives another size. */
const DEFAULT_PAGE_SIZE = 50;

/** The rows a folded group draws when the page names none. */
const KEEP_NONE = () => false;

/** A group of rows; one with no label has no header and never folds. */
export interface BandGroup<Row> {
  key: string;
  label: string | undefined;
  /** What the header draws before the label. */
  glyph?: ReactNode;
  rows: readonly Row[];
}

/** A group as the list draws it, past its fold and its paging. */
export interface ListBand<Row> {
  group: BandGroup<Row>;
  /** Whether the group's rows show; a folded group still draws the rows `keepWhenFolded` keeps. */
  open: boolean;
  /** The rows the group draws: its pages, or what its fold keeps. */
  drawn: readonly Row[];
  /** The rows the group's next Show more draws: a page, or the rest; 0 while none wait. */
  more: number;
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

/** The rows a group draws on its first `pages` pages of `pageSize` rows, and how many the next
 *  Show more draws. */
export function pageOfRows<Row>(
  rows: readonly Row[],
  pages: number,
  pageSize = DEFAULT_PAGE_SIZE
): { drawn: readonly Row[]; more: number } {
  const drawn = rows.slice(0, pages * pageSize);
  return { drawn, more: Math.min(rows.length - drawn.length, pageSize) };
}

/**
 * The groups as drawn: each open group shows its pages of `pageSize` rows, and a folded group shows
 * only the rows `keepWhenFolded` keeps.
 */
export function useListBands<Row>(
  groups: readonly BandGroup<Row>[],
  {
    folds: [folded, toggleFold],
    keepWhenFolded = KEEP_NONE,
    pageSize = DEFAULT_PAGE_SIZE,
  }: { folds: Folds; keepWhenFolded?: (row: Row) => boolean; pageSize?: number }
): ListBands<Row> {
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));
  const bands = groups.map((group): ListBand<Row> => {
    const open = !folded.has(group.key) || group.label === undefined;
    const { drawn, more } = open
      ? pageOfRows(group.rows, pages.get(group.key) ?? 1, pageSize)
      : { drawn: group.rows.filter(keepWhenFolded), more: 0 };
    return { group, open, drawn, more };
  });
  const openFoldedBand = (key: string) => {
    if (folded.has(key)) toggleFold(key);
  };
  return { bands, toggleFold, showMore, openFoldedBand };
}
