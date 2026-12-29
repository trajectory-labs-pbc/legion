import { create } from "zustand";
import { persist } from "zustand/middleware";

import { browserStorage, followOtherTabs } from "./browser-kept";

/**
 * Every flag, in the order the Flags dialog lists them: a part of the fork's app that a person
 * turns on in this browser before it replaces upstream's, with its name in the dialog and what it
 * changes, in one sentence. Each is off until a person turns it on. A flag goes when its part is
 * done: the fork's view then shows for everyone, and the value it leaves in a browser is not read
 * again.
 */
export const FLAGS = {
  "new-inbox": {
    label: "New Inbox",
    description: "The rebuilt Inbox in place of upstream's.",
  },
  "new-issue-page": {
    label: "New issue page",
    description: "One issue in four views, with its sub-issues first, in place of upstream's tabs.",
  },
} as const satisfies Record<string, { label: string; description: string }>;

export type FlagId = keyof typeof FLAGS;

export const FLAG_IDS = Object.keys(FLAGS) as FlagId[];

/** The flags this browser set, each a known flag with a boolean value. */
interface Flags {
  set: Partial<Record<FlagId, boolean>>;
  turn: (id: FlagId, on: boolean) => void;
}

function knownFlags(kept: unknown): Flags["set"] {
  const set = typeof kept === "object" && kept !== null && "set" in kept ? kept.set : undefined;
  if (typeof set !== "object" || set === null) return {};
  return Object.fromEntries(
    Object.entries(set).filter(
      (entry): entry is [FlagId, boolean] =>
        Object.hasOwn(FLAGS, entry[0]) && typeof entry[1] === "boolean"
    )
  );
}

export const useFlags = create<Flags>()(
  persist(
    (set) => ({
      set: {},
      turn: (id, on) => set((flags) => ({ set: { ...flags.set, [id]: on } })),
    }),
    {
      name: "tl-dispatch.flags",
      version: 1,
      storage: browserStorage(),
      // A deleted flag's value, or a damaged one, is dropped as the store loads.
      merge: (kept, current) => ({ ...current, set: knownFlags(kept) }),
    }
  )
);

followOtherTabs(useFlags);

/** Whether a flag is on in this browser. */
export const useFlag = (id: FlagId): boolean => useFlags((flags) => flags.set[id] ?? false);
