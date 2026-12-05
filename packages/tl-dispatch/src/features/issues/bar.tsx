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
import type { IssueSummary } from "@/data/issues/fields";
import {
  GROUPINGS,
  type IssuesAddress,
  type IssuesGrouping,
  type IssuesOrder,
  ORDERS,
  orderOf,
  shownGrouping,
  viewFiltersShown,
  withViewFilters,
} from "./address";
import type { issuesFilters } from "./filters";

const useBarActions = defineActions(
  appCatalog,
  "issues-bar",
  ({
    openFilter,
    openDisplay,
    clearFilters,
  }: {
    openFilter: () => void;
    openDisplay: () => void;
    clearFilters: (() => void) | undefined;
  }) => ({
    filter: { run: openFilter },
    display: { run: openDisplay },
    "clear-filters": { enabled: clearFilters !== undefined, run: () => clearFilters?.() },
  })
);

// Below 768 px a header button shows its icon, and its label stays its name.
const MENU_LABEL = "max-md:sr-only";

const GROUPING_NAMES: Record<IssuesGrouping, string> = {
  status: "Status group",
  project: "Project",
  priority: "Priority",
  assignee: "Assignee",
  none: "No grouping",
};

const ORDER_NAMES: Record<IssuesOrder, string> = {
  priority: "Priority, then updated",
  updated: "Updated",
};

const choices = <T extends string>(values: readonly T[], names: Record<T, string>) =>
  values.map((value) => ({ value, label: names[value] }));

const GROUPING_CHOICES = choices(GROUPINGS, GROUPING_NAMES);
const ORDER_CHOICES = choices(ORDERS, ORDER_NAMES);

/** A Display setting whose choice is one of `options`; a value they do not hold does nothing. */
const setting = <T extends string>(
  id: string,
  label: string,
  value: T,
  options: readonly { value: T; label: string }[],
  apply: (value: T) => void
): DisplaySetting => ({
  id,
  label,
  value,
  options,
  onChange: (next) => {
    const choice = options.find((option) => option.value === next);
    if (choice !== undefined) apply(choice.value);
  },
});

/** The Issues header's controls and the chips' row under it. */
export interface IssuesBar {
  controls: ReactNode;
  /** Nothing while no filter is set. */
  chips: ReactNode;
}

/**
 * The Issues page's Filter picker and Display, and the chips of the set filters with Clear
 * filters. Each writes the address in place (`write`). Clear filters writes back the view's own
 * filters and keeps the display choices; it is off while only those are set.
 */
export function useIssuesBar({
  address,
  filters,
  rows,
  write,
}: {
  address: IssuesAddress;
  filters: ReturnType<typeof issuesFilters>;
  /** The rows the picker's values count. */
  rows: readonly IssueSummary[];
  write: (address: IssuesAddress) => void;
}): IssuesBar {
  const filterMenu = useHeaderMenu(true);
  const displayMenu = useHeaderMenu(true);
  const clear = <CommandButton commandId="issues-bar.clear-filters" size="sm" variant="ghost" />;
  const bar = filterBar({ picker: filters, address, rows, write, end: clear });
  // A view whose own chip was removed has no chip left, yet Clear filters brings it back.
  const chips =
    isDrawn(bar.chips) || viewFiltersShown(address) ? bar.chips : <FilterChips end={clear} />;
  useRegisterCommands(
    appCatalog,
    "issues-bar",
    useBarActions({
      openFilter: filterMenu.openByKey,
      openDisplay: displayMenu.openByKey,
      clearFilters: viewFiltersShown(address) ? undefined : () => write(withViewFilters(address)),
    })
  );
  const settings: DisplaySetting[] = [
    setting("group", "Group by", shownGrouping(address), GROUPING_CHOICES, (group) =>
      write({ ...address, group })
    ),
    setting("order", "Order by", orderOf(address), ORDER_CHOICES, (order) =>
      write({ ...address, order })
    ),
  ];
  const controls = (
    <>
      <FilterMenu
        fields={bar.fields}
        onOpenChange={filterMenu.onOpenChange}
        open={filterMenu.open}
        returnFocusTo={filterMenu.returnFocusTo}
        trigger={<CommandMenuTrigger commandId="issues-bar.filter" labelClassName={MENU_LABEL} />}
      />
      <DisplayMenu
        onOpenChange={displayMenu.onOpenChange}
        open={displayMenu.open}
        returnFocusTo={displayMenu.returnFocusTo}
        settings={settings}
        trigger={<CommandMenuTrigger commandId="issues-bar.display" labelClassName={MENU_LABEL} />}
      />
    </>
  );
  return { controls, chips };
}
