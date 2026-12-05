import { type RoutePath, routes } from "@/navigation/routes";
import type { FlagId } from "@/stores/flags";
import { COMMAND_GROUPS } from "./groups";
import {
  AgentIcon,
  DeliveryIcon,
  InboxIcon,
  IssuesIcon,
  MachinesIcon,
  PipelineIcon,
  PrioritiesIcon,
  SettingsIcon,
} from "./icons";
import type { CommandDefinition, CommandIcon } from "./schema";

/**
 * A page the sidebar lists and a `G` chord jumps to: the sidebar draws its row from the entry,
 * and the catalog makes its `go-*` command from it.
 */
export interface NavDestination {
  route: RoutePath;
  /** Pages with no row of their own, which mark this row as current. */
  members?: readonly RoutePath[];
  /** Marks the row current on its own path alone, not on the pages below it. */
  exact?: true;
  /** The flag the row and its `G` chord wait for. */
  flag?: FlagId;
  label: string;
  icon: CommandIcon;
  /** The letter after `G`: upstream's where it binds one, else a letter of the label that no
   *  other `G` chord holds. */
  key: string;
}

/** The sidebar's destinations by name, in the sidebar's order. */
export const NAV_DESTINATIONS = {
  inbox: { route: routes.inbox.home, label: "Inbox", icon: InboxIcon, key: "i" },
  // An issue's page is not the list's.
  issues: {
    route: routes.issues.list,
    label: "Issues",
    icon: IssuesIcon,
    key: "u",
    exact: true,
    flag: "new-issues",
  },
  agents: { route: routes.agents.list, label: "Agents", icon: AgentIcon, key: "a" },
  priorities: {
    route: routes.priorities.list,
    label: "Priorities",
    icon: PrioritiesIcon,
    key: "o",
  },
  delivery: {
    route: routes.delivery.delivery,
    label: "Delivery",
    icon: DeliveryIcon,
    key: "e",
  },
  pipeline: { route: routes.delivery.pipeline, label: "Pipeline", icon: PipelineIcon, key: "l" },
  machines: {
    route: routes.machines.list,
    // A machine's login is approved and revoked on this page.
    members: [routes["machine-login"].machine],
    label: "Machines",
    icon: MachinesIcon,
    key: "m",
  },
  settings: { route: routes.settings.settings, label: "Settings", icon: SettingsIcon, key: "s" },
} as const satisfies Readonly<Record<string, NavDestination>>;

export type NavName = keyof typeof NAV_DESTINATIONS;

const isNavName = (name: string): name is NavName => Object.hasOwn(NAV_DESTINATIONS, name);

/** The destinations' names, in the sidebar's order. */
export const NAV_NAMES: readonly NavName[] = Object.keys(NAV_DESTINATIONS).filter(isNavName);

/** Whether a destination shows with these flags: one with a flag only while it is on. */
export function destinationShown(
  name: NavName,
  flags: Readonly<Partial<Record<FlagId, boolean>>>
): boolean {
  const { flag }: NavDestination = NAV_DESTINATIONS[name];
  return flag === undefined || flags[flag] === true;
}

type NavCommandName = `go-${NavName}`;

export function navCommandName(name: NavName): NavCommandName {
  return `go-${name}`;
}

export function navCommandDefinitions(): readonly (CommandDefinition & {
  name: NavCommandName;
})[] {
  return NAV_NAMES.map((name) => {
    const destination: NavDestination = NAV_DESTINATIONS[name];
    return {
      name: navCommandName(name),
      label: `Go to ${destination.label}`,
      effect: "moves the reader",
      icon: destination.icon,
      group: COMMAND_GROUPS.navigation,
      keys: [`g ${destination.key}`],
    };
  });
}
