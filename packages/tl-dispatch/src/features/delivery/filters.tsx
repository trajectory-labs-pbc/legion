import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import {
  BotIcon,
  BoxesIcon,
  CircleDotIcon,
  FolderGit2Icon,
  type LucideIcon,
  RocketIcon,
  RotateCcwIcon,
  SignalIcon,
  TerminalIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { deliveryWindow, type WindowChoice, windowMalformed, windowSearch } from "@/data/delivery";
import {
  type DeliveryDisplay,
  deliveryDisplay,
  deliveryDisplaySearch,
} from "@/data/delivery-display";
import {
  type DeliveryFacetField,
  type DeliveryFacetKey,
  type DeliveryFilters,
  deliveryFilterSearch,
  deliveryFilters,
  withFacet,
} from "@/data/delivery-filters";
import { useAddress, usePageNavigate } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { FilterMenu } from "@/parts/filter-menu";
import { HeaderSearch } from "@/parts/view-header";

const ICONS: Record<DeliveryFacetKey, LucideIcon> = {
  rework: RotateCcwIcon,
  deployed: RocketIcon,
  repo: FolderGit2Icon,
  parentAgent: BotIcon,
  session: TerminalIcon,
  issue: CircleDotIcon,
  priority: SignalIcon,
  component: BoxesIcon,
  author: UserIcon,
};

/** What the search box finds a pull request by, as upstream's says. */
const SEARCH_FIELDS = "Title or PR id";

/** The Delivery page's address: its window, its filters and its display, and the moves that set
 *  one and keep the others. Each writes the address in place, as upstream's page does, so Back
 *  leaves the page. */
export function useDeliveryAddress(): {
  window: WindowChoice;
  /** The address names a window it cannot read, which `window` reads as the 28 days. */
  malformed: boolean;
  filters: DeliveryFilters;
  display: DeliveryDisplay;
  setWindow: (choice: WindowChoice) => void;
  setFilters: (filters: DeliveryFilters) => void;
  setDisplay: (display: DeliveryDisplay) => void;
} {
  const { search } = useAddress();
  const navigate = usePageNavigate();
  const window = deliveryWindow(search);
  const filters = deliveryFilters(search);
  const display = deliveryDisplay(search);
  const go = (choice: WindowChoice, nextFilters: DeliveryFilters, nextDisplay: DeliveryDisplay) =>
    navigate(routes.delivery.delivery, {
      search: {
        ...windowSearch(choice),
        ...deliveryFilterSearch(nextFilters),
        ...deliveryDisplaySearch(nextDisplay),
      },
      replace: true,
    });
  return {
    window,
    malformed: windowMalformed(search),
    filters,
    display,
    setWindow: (choice) => go(choice, filters, display),
    setFilters: (next) => go(window, next, display),
    setDisplay: (next) => go(window, filters, next),
  };
}

/** The header's search box and Filter menu: the search writes `q`, and the menu ticks each
 *  facet's values with how many pull requests of the window each holds. Under the facets, the
 *  menu opens the session groups that Parent agent counts by (`onEditGroups`), once the window is
 *  read. */
export function DeliveryFilterControls({
  fields,
  filters,
  onChange,
  onEditGroups,
}: {
  fields: readonly DeliveryFacetField[];
  filters: DeliveryFilters;
  onChange: (filters: DeliveryFilters) => void;
  onEditGroups?: () => void;
}): ReactNode {
  return (
    <>
      <HeaderSearch
        label="Search pull requests"
        onChange={(search) => onChange({ ...filters, search })}
        placeholder="Search"
        title={SEARCH_FIELDS}
        value={filters.search}
      />
      <FilterMenu
        actions={
          onEditGroups === undefined
            ? []
            : [{ label: "Edit session groups\u2026", icon: UsersIcon, onSelect: onEditGroups }]
        }
        fields={fields.map((field) => ({
          id: field.key,
          name: field.name,
          icon: ICONS[field.key],
          options: field.options,
          picked: field.picked,
        }))}
        onPick={(id, values) => {
          const field = fields.find((one) => one.key === id);
          if (field !== undefined) onChange(withFacet(filters, field.key, values));
        }}
      />
    </>
  );
}

/** Each facet with a value picked, as a chip under the header that its × removes. */
export function DeliveryFilterChips({
  fields,
  filters,
  onChange,
}: {
  fields: readonly DeliveryFacetField[];
  filters: DeliveryFilters;
  onChange: (filters: DeliveryFilters) => void;
}): ReactNode {
  const picked = fields.filter((field) => field.picked.length > 0);
  if (picked.length === 0) return null;
  const labelOf = (field: DeliveryFacetField, value: string) =>
    field.options.find((option) => option.value === value)?.label ?? value;
  return (
    <FilterChips>
      {picked.map((field) => (
        <FilterChip
          field={field.name}
          key={field.key}
          onRemove={() => onChange(withFacet(filters, field.key, []))}
          operator={field.picked.length === 1 ? "is" : "is any of"}
          value={field.picked.map((value) => labelOf(field, value)).join(", ")}
        />
      ))}
    </FilterChips>
  );
}
