import { filterBar } from "@legion/ui/blocks/filter-bar";
import { FilterChips } from "@legion/ui/blocks/filter-chips";
import { FilterMenu } from "@legion/ui/blocks/filter-menu";
import { useHeaderMenu } from "@legion/ui/blocks/view-header";
import { DisplayMenu, type DisplaySetting } from "@legion/ui/components/display-menu";
import { isDrawn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton, CommandMenuTrigger } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type ViewFilters, withViewFilters } from "./address";
import type { ListKeys } from "./definition";
import type { ListPicker } from "./filters";
import { keysOf } from "./keys";
import type { ListRoute } from "./use-list-route";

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

const choicesOf = <Key extends string>(named: Record<Key, { label: string }>) =>
  keysOf(named).map((value) => ({ value, label: named[value].label }));

export interface ListBar {
  controls: ReactNode;
  chips: ReactNode;
}

// Clear filters writes back the view's own filters, not none, and keeps the display choices.
export function useListBar<Row, Keys extends ListKeys>({
  list,
  route: { address, resolved, write },
  filters,
  rows,
  filtered,
}: {
  list: ViewFilters<Keys["view"], Keys["filter"]> & {
    groupings: Record<Keys["grouping"], { label: string }>;
    orders: Record<Keys["order"], { label: string }>;
  };
  route: ListRoute<Keys>;
  filters: readonly ListPicker<Row, Keys["filter"]>[];
  /** Every row before the filters, which the picker's values count. */
  rows: readonly Row[];
  /** Filters beyond the view's own are on. */
  filtered: boolean;
}): ListBar {
  const filterMenu = useHeaderMenu(true);
  const displayMenu = useHeaderMenu(true);
  const bar = filterBar({ picker: filters, address, rows, write, end: CLEAR });
  // A view whose own chip was removed has no chip left, yet Clear filters brings it back.
  const chips = isDrawn(bar.chips) || !filtered ? bar.chips : <FilterChips end={CLEAR} />;
  useRegisterCommands(
    appCatalog,
    "list-bar",
    useBarActions({
      openFilter: filterMenu.openByKey,
      openDisplay: displayMenu.openByKey,
      canClear: filtered,
      clearFilters: () => write(withViewFilters(list, resolved.view, address)),
    })
  );
  const settings: DisplaySetting[] = [
    {
      id: "group",
      label: "Group by",
      value: resolved.grouping,
      options: choicesOf(list.groupings),
      onChange: (group) => write({ ...address, group }),
    },
    {
      id: "order",
      label: "Order by",
      value: resolved.order,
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
