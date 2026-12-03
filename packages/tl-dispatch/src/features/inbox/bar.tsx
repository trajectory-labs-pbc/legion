import { DisplayMenu, type DisplaySetting } from "@legion/ui/blocks/display-menu";
import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import { FilterMenu, type FilterMenuField } from "@legion/ui/blocks/filter-menu";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { type ReactNode, useRef, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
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
import {
  chosenOf,
  DIMENSION_LABELS,
  inboxChips,
  PICKER_FIELDS,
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

/** The Inbox header's controls and the chips' row under it, with what opens the Filter picker. */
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  // The people are read on the first open of the assignee's values, then kept (INB-80).
  const [peopleWanted, setPeopleWanted] = useState(false);
  const people = useInboxPeople(peopleWanted);
  // What a key opened a menu from, such as a row, which Escape gives the focus back to (R10).
  const opener = useRef<HTMLElement | null>(null);
  const openByKey = (open: (next: boolean) => void) => () => {
    const from = document.activeElement;
    opener.current = from instanceof HTMLElement && from !== document.body ? from : null;
    open(true);
  };
  const openByPointer = (open: (next: boolean) => void) => (next: boolean) => {
    if (next) opener.current = null;
    open(next);
  };
  // A row a filter took off the page cannot take the focus; the menu's button takes it then.
  const returnFocus = () => (opener.current?.isConnected ? opener.current : null);
  // The menus close with the header, so they never open again on their own when it comes back.
  if (!shown && (filterOpen || displayOpen)) {
    setFilterOpen(false);
    setDisplayOpen(false);
  }
  const filter = useInboxFilter();
  const markAll = useInboxMarkAll(list, address);
  const [threadOrder, setThreadOrder] = useThreadOrder();
  const chips = viewer === undefined ? [] : inboxChips(address, viewer, list?.agentName);
  useRegisterCommands(
    appCatalog,
    "inbox-bar",
    useBarActions({
      shown,
      openFilter: openByKey(setFilterOpen),
      openDisplay: openByKey(setDisplayOpen),
      markAll: markAll.offered ? markAll.markAll : undefined,
      clearFilters: chips.length === 0 ? undefined : () => filter(withoutFilters(address)),
    })
  );
  // Built while the picker closes too, so it never flashes empty.
  const fields =
    viewer === undefined
      ? []
      : PICKER_FIELDS.map((field): FilterMenuField => {
          const label = DIMENSION_LABELS[field];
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
  const settings: DisplaySetting[] = [
    setting("group", "Group by", address.group, GROUP_CHOICES, (group) =>
      filter({ ...address, group })
    ),
    setting("sort", "Sort by", address.sort ?? "newest", SORT_CHOICES, (sort) =>
      filter(withSort(address, sort))
    ),
    setting("thread-order", "Thread order", threadOrder, THREAD_ORDER_CHOICES, setThreadOrder),
  ];
  // Below 768 px a header button shows its icon, and its label stays its name.
  const menuButton = (id: "inbox-bar.filter" | "inbox-bar.display") => {
    const { label, icon: Icon } = appCatalog.command(id);
    return (
      <Button size="sm" variant="ghost">
        {Icon === undefined ? null : <Icon aria-hidden data-icon="inline-start" />}
        <span className="max-md:sr-only">{label}</span>
      </Button>
    );
  };
  const controls = (
    <>
      <FilterMenu
        fields={fields}
        onOpenChange={openByPointer(setFilterOpen)}
        open={filterOpen}
        returnFocusTo={returnFocus}
        trigger={menuButton("inbox-bar.filter")}
      />
      {/* Between Filter and Display, and only while the list holds a row it would mark (INB-90). */}
      <CommandButton
        commandId="inbox-bar.mark-all-read"
        labelClassName="max-md:sr-only"
        size="sm"
        variant="ghost"
      />
      {markAll.failure === undefined ? null : (
        <Text className="min-w-0 truncate" render={<p />} role="alert" size="caption" tone="muted">
          {markAll.failure}
        </Text>
      )}
      <DisplayMenu
        onOpenChange={openByPointer(setDisplayOpen)}
        open={displayOpen}
        returnFocusTo={returnFocus}
        settings={settings}
        trigger={menuButton("inbox-bar.display")}
      />
    </>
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
  };
}
