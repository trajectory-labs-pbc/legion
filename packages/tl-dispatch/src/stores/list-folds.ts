import { create } from "zustand";
import { persist } from "zustand/middleware";

import { browserStorage, followOtherTabs } from "./browser-kept";

/** The groups a person folded on each list, kept in this browser (LR7). A list is named by its
 *  page and its grouping, so a fold under one grouping says nothing of another's groups. */
interface ListFolds {
  /** For each list, its folded groups' keys. */
  folded: Readonly<Record<string, Readonly<Record<string, true>>>>;
  toggleFold: (list: string, group: string) => void;
}

export const useListFolds = create<ListFolds>()(
  persist(
    (set) => ({
      folded: {},
      toggleFold: (list, group) =>
        set(({ folded }) => {
          const { [group]: was, ...others } = folded[list] ?? {};
          const lists = Object.fromEntries(
            Object.entries(folded).filter(([name]) => name !== list)
          );
          const groups: Readonly<Record<string, true>> = was
            ? others
            : { ...others, [group]: true };
          // A list with nothing folded keeps no entry.
          return {
            folded: Object.keys(groups).length === 0 ? lists : { ...lists, [list]: groups },
          };
        }),
    }),
    { name: "tl-dispatch.list-folds", version: 1, storage: browserStorage() }
  )
);

followOtherTabs(useListFolds);
