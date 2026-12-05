import { filterBar } from "@legion/ui/blocks/filter-bar";
import { FilterChips } from "@legion/ui/blocks/filter-chips";
import { FilterMenu } from "@legion/ui/blocks/filter-menu";
import { useHeaderMenu } from "@legion/ui/blocks/view-header";
import { DisplayMenu, type DisplaySetting } from "@legion/ui/components/display-menu";
import type { PickerFilter } from "@legion/ui/lib/filters";
import { isDrawn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton, CommandMenuTrigger } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { shownGrouping, shownOrder, viewFiltersShown, withViewFilters } from "./address";
import type { List, ListAddress } from "./definition";

const useBarActions = defineActions(
  appCatalog,
  "list-bar",
  (bar: {
    openFilter: () => void;
    openDisplay: () => void;
    canClear: boolean;
    clearFilters: () => void;
  }) => ({
    filter: { run: bar.openFilter },
    display: { run: bar.openDisplay },
    "clear-filters": { enabled: bar.canClear, run: bar.clearFilters },
  })
);

const FILTER = <CommandMenuTrigger commandId="list-bar.filter" labelClassName="max-md:sr-only" />;
const DISPLAY = <CommandMenuTrigger commandId="list-bar.display" labelClassName="max-md:sr-only" />;
const CLEAR = <CommandButton commandId="list-bar.clear-filters" size="sm" variant="ghost" />;

const choicesOf = (named: Readonly<Record<string, { label: string }>>) =>
  Object.entries(named).map(([value, { label }]) => ({ value, label }));

export interface ListBar {
  controls: ReactNode;
  chips: ReactNode;
}

// Clear filters writes back the view's own filters, not none, and keeps the display choices.
export function useListBar<Row, Context>({
  list,
  address,
  filters,
  rows,
  write,
}: {
  list: List<Row, Context>;
  address: ListAddress;
  filters: readonly PickerFilter<ListAddress, Row>[];
  /** Every row before the filters, which the picker's values count. */
  rows: readonly Row[];
  write: (address: ListAddress) => void;
}): ListBar {
  const filterMenu = useHeaderMenu(true);
  const displayMenu = useHeaderMenu(true);
  const bar = filterBar({ picker: filters, address, rows, write, end: CLEAR });
  const onlyViewFilters = viewFiltersShown(list, address);
  // A view whose own chip was removed has no chip left, yet Clear filters brings it back.
  const chips = isDrawn(bar.chips) || onlyViewFilters ? bar.chips : <FilterChips end={CLEAR} />;
  useRegisterCommands(
    appCatalog,
    "list-bar",
    useBarActions({
      openFilter: filterMenu.openByKey,
      openDisplay: displayMenu.openByKey,
      canClear: !onlyViewFilters,
      clearFilters: () => write(withViewFilters(list, address)),
    })
  );
  const settings: DisplaySetting[] = [
    {
      id: "group",
      label: "Group by",
      value: shownGrouping(list, address),
      options: choicesOf(list.groupings),
      onChange: (group) => write({ ...address, group }),
    },
    {
      id: "order",
      label: "Order by",
      value: shownOrder(list, address),
      options: choicesOf(list.orders),
      onChange: (order) => write({ ...address, order }),
    },
  ];
  const controls = (
    <>
      <FilterMenu
        fields={bar.fields}
        onOpenChange={filterMenu.onOpenChange}
        open={filterMenu.open}
        returnFocusTo={filterMenu.returnFocusTo}
        trigger={FILTER}
      />
      <DisplayMenu
        onOpenChange={displayMenu.onOpenChange}
        open={displayMenu.open}
        returnFocusTo={displayMenu.returnFocusTo}
        settings={settings}
        trigger={DISPLAY}
      />
    </>
  );
  return { controls, chips };
}
