import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { PlusIcon, Settings2Icon } from "lucide-react";
import type { ReactNode } from "react";

import { PRIORITY_HEADERS, type PriorityColumnId, type PriorityView } from "@/data/priority-list";
import { HeaderButton, HeaderSearch } from "@/parts/view-header";
import { ROW_COUNTS, type RowPart } from "./row";

/** What the list sorts by, in the menu's words: upstream's columns, the place named so. */
const SORTS: readonly { id: PriorityColumnId; label: string }[] = [
  { id: "order", label: "Place" },
  { id: "title", label: PRIORITY_HEADERS.title },
  { id: "owner", label: PRIORITY_HEADERS.owner },
  { id: "in-flight", label: PRIORITY_HEADERS["in-flight"] },
  { id: "waiting", label: PRIORITY_HEADERS.waiting },
  { id: "backlog", label: PRIORITY_HEADERS.backlog },
  { id: "closed", label: PRIORITY_HEADERS.closed },
  { id: "newest", label: PRIORITY_HEADERS.newest },
];

/** The parts of a row the menu shows or hides, in the row's order. */
const PARTS: readonly { id: RowPart; label: string }[] = [
  { id: "description", label: "Description" },
  ...ROW_COUNTS.map(({ id, label }) => ({ id, label })),
  { id: "owner", label: PRIORITY_HEADERS.owner },
  { id: "newest", label: PRIORITY_HEADERS.newest },
];

/** The list's search box, upstream's: the title and the owner, in `p.q`. */
export function PrioritiesSearch({
  value,
  onChange,
}: {
  value: string;
  onChange: (search: string) => void;
}): ReactNode {
  return (
    <HeaderSearch
      label="Search priorities"
      onChange={onChange}
      placeholder="Search priorities: title, owner"
      title="Title, owner"
      value={value}
    />
  );
}

/**
 * The header's Display menu: what the list is sorted by and in which direction, which writes the
 * address (`p.sort`), and the parts each row shows, which this reader keeps.
 */
export function PrioritiesDisplay({
  view,
  onView,
  shown,
  onShow,
}: {
  view: PriorityView;
  onView: (view: PriorityView) => void;
  shown: ReadonlySet<RowPart>;
  onShow: (part: RowPart, shown: boolean) => void;
}): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<HeaderButton icon={Settings2Icon} label="Display" />} />
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(picked) => {
              const sort = SORTS.find((one) => one.id === picked);
              if (sort !== undefined)
                onView({ ...view, sort: { id: sort.id, desc: view.sort.desc } });
            }}
            value={view.sort.id}
          >
            {SORTS.map((sort) => (
              <DropdownMenuRadioItem closeOnClick={false} key={sort.id} value={sort.id}>
                {sort.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Direction</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(picked) =>
              onView({ ...view, sort: { id: view.sort.id, desc: picked === "descending" } })
            }
            value={view.sort.desc ? "descending" : "ascending"}
          >
            <DropdownMenuRadioItem closeOnClick={false} value="ascending">
              Ascending
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem closeOnClick={false} value="descending">
              Descending
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Columns</DropdownMenuLabel>
          {PARTS.map((part) => (
            <DropdownMenuCheckboxItem
              checked={shown.has(part.id)}
              closeOnClick={false}
              key={part.id}
              onCheckedChange={(checked) => onShow(part.id, checked)}
            >
              {part.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The header's New priority, which opens the form at the list's top. */
export function NewPriorityButton({ onClick }: { onClick: () => void }): ReactNode {
  return <HeaderButton icon={PlusIcon} label="New priority" onClick={onClick} />;
}
