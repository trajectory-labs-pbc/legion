import { ListRow } from "@legion/ui/blocks/list-row";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@legion/ui/components/sheet";
import { Text } from "@legion/ui/components/text";
import { listOutset } from "@legion/ui/lib/typography";
import type { ReactNode } from "react";

/**
 * A table's rows below 768 px (LR2): one 36 px line each, its name then one end part, and a press
 * opens the row's details (`onOpen`), where its other facts and its actions are. Nothing scrolls
 * sideways.
 */
export function PhoneRows<Row>({
  empty,
  end,
  label,
  name,
  onOpen,
  rowKey,
  rows,
}: {
  /** What an empty list says. */
  empty: string;
  end: (row: Row) => ReactNode;
  /** The list's name, such as the section's. */
  label: string;
  name: (row: Row) => string;
  onOpen: (row: Row) => void;
  rowKey: (row: Row) => string;
  rows: readonly Row[];
}): ReactNode {
  if (rows.length === 0) {
    return (
      <Text render={<p />} tone="muted">
        {empty}
      </Text>
    );
  }
  return (
    <ul aria-label={label} className={listOutset}>
      {rows.map((row) => (
        <li key={rowKey(row)}>
          <ListRow
            end={end(row)}
            render={<button aria-haspopup="dialog" onClick={() => onOpen(row)} type="button" />}
            title={name(row)}
          />
        </li>
      ))}
    </ul>
  );
}

/** One row's details, in a sheet over the page: its title, then `children`, its facts and its
 *  actions. Open while `open`; closing it calls `onClose`. */
export function RowSheet({
  children,
  onClose,
  open,
  title,
}: {
  children: ReactNode;
  onClose: () => void;
  open: boolean;
  title: string;
}): ReactNode {
  return (
    <Sheet
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      open={open}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle className="truncate">{title}</SheetTitle>
        </SheetHeader>
        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
