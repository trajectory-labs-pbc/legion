import { DisplayMenu, type DisplaySetting } from "@legion/ui/blocks/display-menu";
import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import { FilterMenu, type FilterMenuField } from "@legion/ui/blocks/filter-menu";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { ListFilterIcon, SlidersHorizontalIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  choiceOf,
  GROUP_CHOICES,
  SHOW_CHOICES,
  SORT_CHOICES,
  THREAD_ORDER_CHOICES,
  useInboxMarkAll,
  useThreadOrder,
  withShow,
  withSort,
} from "@/data/inbox/display";
import {
  chosenOf,
  inboxChips,
  PICKER_FIELDS,
  PICKER_LABELS,
  pickerValues,
  withChosen,
  withoutFilters,
} from "@/data/inbox/filters";
import type { InboxList, InboxListAddress } from "@/data/inbox/list";
import { useInboxPeople } from "@/data/inbox/reads";
import { useInboxFilter } from "@/navigation/hooks";

const useBarActions = defineActions(
  appCatalog,
  "inbox-bar",
  ({
    shown,
    openDisplay,
    markAll,
    clearFilters,
  }: {
    shown: boolean;
    openDisplay: () => void;
    markAll: (() => void) | undefined;
    clearFilters: (() => void) | undefined;
  }) => ({
    display: { enabled: shown, run: openDisplay },
    "mark-all-read": { enabled: shown && markAll !== undefined, run: () => markAll?.() },
    "clear-filters": { enabled: shown && clearFilters !== undefined, run: () => clearFilters?.() },
  })
);

/** The Inbox header's controls and the chips' row under it, with what opens the Filter picker. */
export interface InboxBar {
  controls: ReactNode;
  /** Nothing while no filter is set (R10). */
  chips: ReactNode;
  openFilter: () => void;
}

/**
 * The Inbox's Filter picker, Mark all read and Display, after the header's tabs, and the chips
 * of the set filters with Clear filters (R10). `shown` is false while a row is read in the list's
 * place, which hides the header: then `Shift+V`, `Alt+U` and `Alt+Shift+F` stay the browser's.
 * The two menus' open state is this component's, so a reload closes them.
 */
export function useInboxBar({
  address,
  list,
  viewer,
  agentName,
  shown,
}: {
  address: InboxListAddress;
  list: InboxList | undefined;
  viewer: string | undefined;
  agentName: string | undefined;
  shown: boolean;
}): InboxBar {
  const [filterOpen, setFilterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  // The people are read on the first open of the assignee's values, then kept (INB-80).
  const [peopleWanted, setPeopleWanted] = useState(false);
  const people = useInboxPeople(peopleWanted);
  const filter = useInboxFilter();
  const markAll = useInboxMarkAll(list, address);
  const [threadOrder, setThreadOrder] = useThreadOrder();
  const chips = viewer === undefined ? [] : inboxChips(address, viewer, agentName);
  useRegisterCommands(
    appCatalog,
    "inbox-bar",
    useBarActions({
      shown,
      openDisplay: () => setDisplayOpen(true),
      markAll: markAll.offered ? markAll.markAll : undefined,
      clearFilters: chips.length === 0 ? undefined : () => filter(withoutFilters(address)),
    })
  );
  const fields =
    viewer === undefined
      ? []
      : PICKER_FIELDS.map((field): FilterMenuField => {
          const label = PICKER_LABELS[field];
          const values = pickerValues({
            field,
            address,
            candidates: list?.candidates ?? [],
            viewer,
            people: people.state === "ready" ? people.data : [],
          });
          const common = {
            id: field,
            label,
            values,
            selected: chosenOf(field, address, viewer),
            onChange: (next: string[]) => filter(withChosen(address, field, next)),
          };
          if (field !== "assignee") {
            return { ...common, emptyMessage: `No matching ${label.toLowerCase()}.` };
          }
          return {
            ...common,
            emptyMessage:
              peopleWanted && people.state === "loading"
                ? "Loading people…"
                : "No matching person.",
            // The filter keeps working from the address without the people (INB-81).
            ...(people.state === "error" ? { error: "Could not load the people list." } : {}),
            onOpen: () => setPeopleWanted(true),
          };
        });
  // Each choice comes from the menu's own options, so `choiceOf` finds it.
  const settings: DisplaySetting[] = [
    {
      id: "group",
      label: "Group by",
      value: address.group,
      options: GROUP_CHOICES,
      onChange: (value) => {
        const group = choiceOf(GROUP_CHOICES, value);
        if (group !== undefined) filter({ ...address, group });
      },
    },
    {
      id: "sort",
      label: "Sort by",
      value: address.sort ?? "newest",
      options: SORT_CHOICES,
      onChange: (value) => {
        const sort = choiceOf(SORT_CHOICES, value);
        if (sort !== undefined) filter(withSort(address, sort));
      },
    },
    {
      id: "show",
      label: "Show",
      value: address.show ?? "inbox",
      options: SHOW_CHOICES,
      onChange: (value) => {
        const show = choiceOf(SHOW_CHOICES, value);
        if (show !== undefined) filter(withShow(address, show));
      },
    },
    {
      id: "thread-order",
      label: "Thread order",
      value: threadOrder,
      options: THREAD_ORDER_CHOICES,
      onChange: (value) => {
        const order = choiceOf(THREAD_ORDER_CHOICES, value);
        if (order !== undefined) setThreadOrder(order);
      },
    },
  ];
  // Below 768 px a menu button shows its icon, and its label stays its name.
  const menuButton = (label: string, icon: ReactNode) => (
    <Button size="sm" variant="ghost">
      {icon}
      <span className="max-md:sr-only">{label}</span>
    </Button>
  );
  const controls = (
    <div className="flex shrink-0 items-center gap-1">
      <FilterMenu
        fields={fields}
        onOpenChange={setFilterOpen}
        open={filterOpen}
        trigger={menuButton("Filter", <ListFilterIcon aria-hidden data-icon="inline-start" />)}
      />
      {/* Between Filter and Display, and only while the list holds a row it would mark (INB-90). */}
      <CommandButton commandId="inbox-bar.mark-all-read" size="sm" variant="ghost" />
      {markAll.failure === undefined ? null : (
        <Text className="truncate" render={<p />} role="alert" size="caption" tone="muted">
          {markAll.failure}
        </Text>
      )}
      <DisplayMenu
        onOpenChange={setDisplayOpen}
        open={displayOpen}
        settings={settings}
        trigger={menuButton(
          "Display",
          <SlidersHorizontalIcon aria-hidden data-icon="inline-start" />
        )}
      />
    </div>
  );
  return {
    controls,
    chips:
      chips.length === 0 ? null : (
        <FilterChips
          end={<CommandButton commandId="inbox-bar.clear-filters" size="sm" variant="ghost" />}
        >
          {chips.map((chip) => (
            <FilterChip
              field={chip.field}
              key={chip.key}
              onRemove={() => filter(chip.without)}
              operator={chip.operator}
              value={chip.value}
            />
          ))}
        </FilterChips>
      ),
    openFilter: () => setFilterOpen(true),
  };
}
