import { movedListWidth, SplitView, SplitViewDivider } from "@legion/ui/blocks/split-view";
import { type ReactNode, type RefObject, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { LIST_WIDTH, useListWidth } from "@/data/inbox/list-width";

const useDividerActions = defineActions(
  appCatalog,
  "split-view",
  ({
    divider,
    shown,
    listWidth,
    setListWidth,
  }: {
    divider: RefObject<HTMLHRElement | null>;
    shown: boolean;
    listWidth: number;
    setListWidth: (next: number) => void;
  }) => {
    // Only while the line has the focus, so the arrows and Enter stay the page's elsewhere.
    const focused = () => divider.current !== null && document.activeElement === divider.current;
    const on = { enabled: shown, when: focused };
    const by = (step: number) => {
      if (divider.current === null) return;
      setListWidth(movedListWidth(divider.current, listWidth, step));
    };
    return {
      "widen-pane": { ...on, run: () => by(-LIST_WIDTH.step) },
      "narrow-pane": { ...on, run: () => by(LIST_WIDTH.step) },
      "reset-pane": { ...on, run: () => setListWidth(LIST_WIDTH.first) },
    };
  }
);

/**
 * The list at the width the reader keeps for their browser, and beside it the pane, with the line between them: a drag, the arrow keys and Enter on it move it, and a double-click puts it
 * back. Without a pane the list takes the width, and `inPlace` reads a row there instead.
 */
export function ReadingSplit({
  list,
  pane,
  paneId,
  inPlace,
  className,
}: {
  list: ReactNode;
  /** The pane beside the list, or null; `paneId` is its id. */
  pane: ReactNode;
  paneId: string;
  inPlace: ReactNode;
  className?: string;
}): ReactNode {
  const [listWidth, setListWidth] = useListWidth();
  const divider = useRef<HTMLHRElement>(null);
  const shown = pane !== null;
  useRegisterCommands(
    appCatalog,
    "split-view",
    useDividerActions({ divider, shown, listWidth, setListWidth })
  );
  return (
    <SplitView className={className} listWidth={listWidth} split={shown}>
      {list}
      {shown ? (
        <SplitViewDivider
          aria-controls={paneId}
          aria-label="Resize the list"
          onReset={() => setListWidth(LIST_WIDTH.first)}
          onListWidth={setListWidth}
          ref={divider}
          listWidth={listWidth}
        />
      ) : null}
      {pane}
      {inPlace}
    </SplitView>
  );
}
