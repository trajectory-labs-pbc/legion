import { filterBar } from "@legion/ui/blocks/filter-bar";
import { FilterMenu } from "@legion/ui/blocks/filter-menu";
import { useHeaderMenu } from "@legion/ui/blocks/view-header";
import { DisplayMenu, type DisplaySetting } from "@legion/ui/components/display-menu";
import type { ReactNode } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton, CommandMenuTrigger } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import type { IssueSummary } from "@/data/issues/fields";
import {
  type IssuesAddress,
  type IssuesGrouping,
  type IssuesOrder,
  orderOf,
  shownGrouping,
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

const GROUPING_CHOICES: readonly { value: IssuesGrouping; label: string }[] = [
  { value: "status", label: "Status group" },
  { value: "project", label: "Project" },
  { value: "priority", label: "Priority" },
  { value: "assignee", label: "Assignee" },
  { value: "none", label: "No grouping" },
];

const ORDER_CHOICES: readonly { value: IssuesOrder; label: string }[] = [
  { value: "priority", label: "Priority, then updated" },
  { value: "updated", label: "Updated" },
];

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
  /** Clear filters, none while no filter is set. */
  clear: (() => void) | undefined;
}

/**
 * The Issues page's Filter picker and Display, and the chips of the set filters with Clear
 * filters. Each writes the address in place (`write`). Clear filters keeps the view and the
 * display choices.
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
  const bar = filterBar({
    picker: filters,
    address,
    rows,
    write,
    end: <CommandButton commandId="issues-bar.clear-filters" size="sm" variant="ghost" />,
  });
  useRegisterCommands(
    appCatalog,
    "issues-bar",
    useBarActions({
      openFilter: filterMenu.openByKey,
      openDisplay: displayMenu.openByKey,
      clearFilters: bar.clear,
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
  return { controls, chips: bar.chips, clear: bar.clear };
}
