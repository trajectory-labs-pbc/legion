import { create } from "zustand";
import { persist } from "zustand/middleware";

import { browserStorage, followOtherTabs } from "./browser-kept";

/** A part of the fork's app that a person turns on in this browser before it replaces upstream's. */
export interface FlagDefinition {
  /** The flag's name in the Flags dialog. */
  label: string;
  /** What turning it on changes, in one sentence. */
  description: string;
  /** Whether the flag is on for a person who never set it. */
  default: boolean;
}

/**
 * Every flag, in the order the Flags dialog lists them. A flag goes when its part is done: the
 * fork's view then shows for everyone, and the key it leaves in a browser is not read again.
 */
export const FLAGS = {
  "new-inbox": {
    label: "New Inbox",
    description: "The rebuilt Inbox in place of upstream's.",
    default: false,
  },
} as const satisfies Record<string, FlagDefinition>;

export type FlagId = keyof typeof FLAGS;

export const FLAG_IDS: readonly FlagId[] = Object.keys(FLAGS).filter(
  (id): id is FlagId => id in FLAGS
);

/** The flags this browser set, each against its default. */
interface Flags {
  set: Partial<Record<FlagId, boolean>>;
  turn: (id: FlagId, on: boolean) => void;
}

export const useFlags = create<Flags>()(
  persist(
    (set) => ({
      set: {},
      turn: (id, on) => set((flags) => ({ set: { ...flags.set, [id]: on } })),
    }),
    { name: "tl-dispatch.flags", version: 1, storage: browserStorage() }
  )
);

followOtherTabs(useFlags);

/** Whether a flag is on in this browser. */
export const useFlag = (id: FlagId): boolean =>
  useFlags((flags) => flags.set[id] ?? FLAGS[id].default);
