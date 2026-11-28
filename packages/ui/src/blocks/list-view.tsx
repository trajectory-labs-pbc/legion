import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { isDrawn } from "#registry/legion/lib/utils";
import { Button } from "#registry/legion/ui/button";

/** A group's Show more: how many rows it draws when known, and the group it draws them in. */
interface ListViewMore {
  /** The rows the next press draws; unknown, the control says "Show more". */
  count?: number;
  /** The group's name, said after the count ("Show 50 more in Later"). */
  within?: string;
  loading?: boolean;
  onShowMore: () => void;
}

/** One group of a `ListView`: its header, the rows it draws, and its Show more. */
interface ListViewGroup {
  key: string;
  /** Stays at the list's top while the group's rows scroll under it; none draws no item. */
  header?: ReactNode;
  rows: readonly { key: string; node: ReactNode }[];
  /** There while rows wait behind it. */
  more?: ListViewMore;
}

/** The one Show more of a list (LR12): a row of the list's shape that draws the next rows. */
function ShowMore({ count, within, loading = false, onShowMore }: ListViewMore) {
  return (
    <Button
      className="mx-inset flex h-list-row-1 justify-start rounded-md px-row-pad text-muted-foreground"
      data-slot="list-show-more"
      loading={loading}
      onClick={onShowMore}
      variant="ghost"
    >
      {count === undefined ? "Show more" : `Show ${count} more`}
      {within === undefined ? "" : ` in ${within}`}
    </Button>
  );
}

/** Where a group's item sits in its group's block of rows: the block is padded 4 px at its top and
 *  its bottom (LR11), so the first and the last items carry that padding. */
function blockPadding(at: number, last: number) {
  return cn(at === 0 && "pt-1", at === last && "pb-1");
}

/**
 * A list's groups as one keyed list (LR11): each header, row and Show more is an item of the same
 * list, so a row that moves to another group moves there and keeps its state. A group's rows and
 * its Show more are one block, 4 px from its header and from the next one; a list with no groups
 * is one such block. Each header stays at the top of the list's scroller, and the scroller adds no
 * padding of its own, so the first header sits under the view header's line. Each item names its
 * group in `data-list-group`, which a list's commands read from the focus.
 */
function ListView({
  groups,
  className,
  ...props
}: Omit<ComponentProps<"ul">, "children"> & { groups: readonly ListViewGroup[] }) {
  return (
    <ul className={className} data-slot="list-view" {...props}>
      {groups.flatMap((group) => {
        const items = [
          ...group.rows.map((row) => ({ key: `row:${row.key}`, node: row.node })),
          ...(group.more === undefined
            ? []
            : [{ key: `more:${group.key}`, node: <ShowMore {...group.more} /> }]),
        ];
        return [
          isDrawn(group.header) ? (
            <li
              className="sticky top-0 z-10"
              data-list-group={group.key}
              key={`header:${group.key}`}
            >
              {group.header}
            </li>
          ) : null,
          ...items.map((item, at) => (
            <li
              className={blockPadding(at, items.length - 1) || undefined}
              data-list-group={group.key}
              key={item.key}
            >
              {item.node}
            </li>
          )),
        ];
      })}
    </ul>
  );
}

export { ListView, type ListViewGroup, type ListViewMore };
