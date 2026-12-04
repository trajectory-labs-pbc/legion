import { filterBar } from "@legion/ui/blocks/filter-bar";
import { FilterMenu } from "@legion/ui/blocks/filter-menu";
import { useHeaderMenu } from "@legion/ui/blocks/view-header";
import { DisplayMenu, type DisplaySetting } from "@legion/ui/components/display-menu";
import { Text } from "@legion/ui/components/text";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton, CommandMenuTrigger } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  type DisplayChoice,
  GROUP_CHOICES,
  SORT_CHOICES,
  THREAD_ORDER_CHOICES,
  useInboxMarkAll,
  useThreadOrder,
  withSort,
} from "@/data/inbox/display";
import { agentFilter, inboxPickerFilters } from "@/data/inbox/filters";
import type { InboxList, InboxListAddress } from "@/data/inbox/list";
import { useInboxPeople } from "@/data/inbox/reads";
import { useInboxFilter } from "@/navigation/hooks";

const useBarActions = defineActions(
  appCatalog,
  "inbox-bar",
  ({
    shown,
    openFilter,
    openDisplay,
    markAll,
    clearFilters,
  }: {
    shown: boolean;
    openFilter: () => void;
    openDisplay: () => void;
    markAll: (() => void) | undefined;
    clearFilters: (() => void) | undefined;
  }) => ({
    filter: { enabled: shown, run: openFilter },
    display: { enabled: shown, run: openDisplay },
    "mark-all-read": { enabled: shown && markAll !== undefined, run: () => markAll?.() },
    "clear-filters": { enabled: shown && clearFilters !== undefined, run: () => clearFilters?.() },
  })
);

// Below 768 px a header button shows its icon, and its label stays its name.
const MENU_LABEL = "max-md:sr-only";

/** A Display setting whose choice is one of `options`; a value they do not hold does nothing. */
const setting = <T extends string>(
  id: string,
  label: string,
  value: T,
  options: readonly DisplayChoice<T>[],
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

/** The Inbox header's controls and the chips' row under it. */
export interface InboxBar {
  controls: ReactNode;
  /** Nothing while no filter is set (R10). */
  chips: ReactNode;
}

/**
 * The Inbox's Filter picker, Mark all read and Display, after the header's tabs, and the chips
 * of the set filters with Clear filters (R10). `shown` is false while a row is read in the list's
 * place, which hides the header: then `f`, `Shift+V`, `Alt+U` and `Alt+Shift+F` stay the
 * browser's. Display offers no Show until the Dismissed view lists its rows (INB-89).
 * The two menus' open state is this component's, so a reload closes them.
 */
export function useInboxBar({
  address,
  list,
  viewer,
  shown,
}: {
  address: InboxListAddress;
  list: InboxList | undefined;
  viewer: string | undefined;
  shown: boolean;
}): InboxBar {
  const filterMenu = useHeaderMenu(shown);
  const displayMenu = useHeaderMenu(shown);
  // The people are read on the first open of the assignee's values, then kept (INB-80).
  const [peopleWanted, setPeopleWanted] = useState(false);
  const people = useInboxPeople(peopleWanted);
  const filter = useInboxFilter();
  const markAll = useInboxMarkAll(list, address);
  const [threadOrder, setThreadOrder] = useThreadOrder();
  // Built while the picker closes too, so it never flashes empty.
  const bar =
    viewer === undefined
      ? undefined
      : filterBar({
          picker: inboxPickerFilters(viewer, people.state === "ready" ? people.data : []),
          chipOnly: [agentFilter(list?.agentName)],
          address,
          rows: list?.candidates ?? [],
          write: filter,
          end: <CommandButton commandId="inbox-bar.clear-filters" size="sm" variant="ghost" />,
          extras: {
            assignee: {
              emptyMessage:
                peopleWanted && people.state === "loading"
                  ? "Loading people…"
                  : "No matching person.",
              // The filter keeps working from the address without the people (INB-81).
              ...(people.state === "error" ? { error: "Could not load the people list." } : {}),
              onOpen: () => setPeopleWanted(true),
            },
          },
        });
  useRegisterCommands(
    appCatalog,
    "inbox-bar",
    useBarActions({
      shown,
      openFilter: filterMenu.openByKey,
      openDisplay: displayMenu.openByKey,
      markAll: markAll.offered ? markAll.markAll : undefined,
      clearFilters: bar?.clear,
    })
  );
  const settings: DisplaySetting[] = [
    setting("group", "Group by", address.group, GROUP_CHOICES, (group) =>
      filter({ ...address, group })
    ),
    setting("sort", "Sort by", address.sort ?? "newest", SORT_CHOICES, (sort) =>
      filter(withSort(address, sort))
    ),
    setting("thread-order", "Thread order", threadOrder, THREAD_ORDER_CHOICES, setThreadOrder),
  ];
  const controls = (
    <>
      <FilterMenu
        fields={bar?.fields ?? []}
        onOpenChange={filterMenu.onOpenChange}
        open={filterMenu.open}
        returnFocusTo={filterMenu.returnFocusTo}
        trigger={<CommandMenuTrigger commandId="inbox-bar.filter" labelClassName={MENU_LABEL} />}
      />
      {/* Between Filter and Display, and only while the list holds a row it would mark (INB-90). */}
      <CommandButton
        commandId="inbox-bar.mark-all-read"
        labelClassName={MENU_LABEL}
        size="sm"
        variant="ghost"
      />
      {markAll.failure === undefined ? null : (
        <Text className="min-w-0 truncate" render={<p />} role="alert" size="caption" tone="muted">
          {markAll.failure}
        </Text>
      )}
      <DisplayMenu
        onOpenChange={displayMenu.onOpenChange}
        open={displayMenu.open}
        returnFocusTo={displayMenu.returnFocusTo}
        settings={settings}
        trigger={<CommandMenuTrigger commandId="inbox-bar.display" labelClassName={MENU_LABEL} />}
      />
    </>
  );
  return {
    controls,
    chips: bar?.chips,
  };
}
