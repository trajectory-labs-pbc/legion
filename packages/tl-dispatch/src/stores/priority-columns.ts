import { create } from "zustand";
import { persist } from "zustand/middleware";

import { browserStorage, followOtherTabs } from "./browser-kept";

/** The parts of a Priorities row a reader showed or hid under Display, by column id, beside
 *  what each opens with: kept for this reader, as upstream keeps its table's columns. */
interface PriorityColumns {
  readonly shown: Readonly<Record<string, boolean>>;
  show: (id: string, shown: boolean) => void;
}

export const usePriorityColumns = create<PriorityColumns>()(
  persist(
    (set) => ({
      shown: {},
      show: (id, shown) => set(({ shown: was }) => ({ shown: { ...was, [id]: shown } })),
    }),
    { name: "tl-dispatch.priority-columns", version: 1, storage: browserStorage() }
  )
);

followOtherTabs(usePriorityColumns);
