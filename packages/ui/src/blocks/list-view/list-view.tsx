import type { ComponentProps, ReactNode } from "react";

import { isDrawn } from "#registry/legion/lib/utils";

interface ListViewGroup {
  key: string;
  header?: ReactNode;
  rows: readonly { key: string; node: ReactNode }[];
  end?: ReactNode;
}

/** Each header, row and end is an item of the same keyed list, so a row that moves to another
 *  group moves there and keeps its state. Each item names its group in `data-list-group`, which a
 *  list's commands read from the focus. */
function ListView({
  groups,
  className,
  ...props
}: Omit<ComponentProps<"ul">, "children"> & { groups: readonly ListViewGroup[] }) {
  return (
    <ul className={className} data-slot="list-view" {...props}>
      {groups.flatMap((group) => [
        isDrawn(group.header) ? (
          <li
            className="sticky top-0 z-raised"
            data-list-group={group.key}
            key={`header:${group.key}`}
          >
            {group.header}
          </li>
        ) : null,
        ...group.rows.map((row) => (
          <li data-list-group={group.key} key={`row:${row.key}`}>
            {row.node}
          </li>
        )),
        isDrawn(group.end) ? (
          <li data-list-group={group.key} key={`end:${group.key}`}>
            {group.end}
          </li>
        ) : null,
      ])}
    </ul>
  );
}

export { ListView, type ListViewGroup };
