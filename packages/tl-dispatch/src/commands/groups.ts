import type { CommandGroup } from "./schema";

/** Declare each section once, here: the shortcuts sheet compares groups by id. */
export const COMMAND_GROUPS = {
  general: { id: "general", label: "General" },
  navigation: { id: "navigation", label: "Navigation" },
  layout: { id: "layout", label: "Layout" },
  list: { id: "list", label: "List" },
  help: { id: "help", label: "Help" },
} as const satisfies Record<string, CommandGroup>;

export const DEFAULT_GROUP: CommandGroup = COMMAND_GROUPS.general;
