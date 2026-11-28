import { create } from "zustand";
import { persist } from "zustand/middleware";

import { browserStorage, followOtherTabs } from "./browser-kept";

/** The groups a person folded on each list, kept in this browser (LR14). A list is named by its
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
          return { folded: { ...folded, [list]: was ? others : { ...others, [group]: true } } };
        }),
    }),
    { name: "tl-dispatch.list-folds", version: 1, storage: browserStorage() }
  )
);

followOtherTabs(useListFolds);
