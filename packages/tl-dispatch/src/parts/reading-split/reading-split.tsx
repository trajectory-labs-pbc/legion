import { drawableMax, SplitView, SplitViewDivider } from "@legion/ui/blocks/split-view";
import { type ReactNode, type RefObject, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { PANE_SHARE, usePaneShare } from "@/data/inbox/pane-share";

const useDividerActions = defineActions(
  appCatalog,
  "split-view",
  ({
    divider,
    shown,
    share,
    setShare,
  }: {
    divider: RefObject<HTMLHRElement | null>;
    shown: boolean;
    share: number;
    setShare: (next: number) => void;
  }) => {
    // Only while the line has the focus, so the arrows and Enter stay the page's elsewhere.
    const focused = () => divider.current !== null && document.activeElement === divider.current;
    const on = { enabled: shown, when: focused };
    // From the line as drawn, and held to what it can draw, as a drag is.
    const by = (step: number) => {
      if (divider.current === null) return;
      const cap = drawableMax(divider.current);
      setShare(Math.min(cap, Math.min(share, cap) + step));
    };
    return {
      "widen-pane": { ...on, run: () => by(PANE_SHARE.step) },
      "narrow-pane": { ...on, run: () => by(-PANE_SHARE.step) },
      "reset-pane": { ...on, run: () => setShare(PANE_SHARE.first) },
    };
  }
);

/**
 * The list, and beside it the pane at the share the reader keeps for their browser, with the
 * line between them: a drag, the arrow keys and Enter on it move it, and a double-click puts it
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
  const [share, setShare] = usePaneShare();
  const divider = useRef<HTMLHRElement>(null);
  const shown = pane !== null;
  useRegisterCommands(
    appCatalog,
    "split-view",
    useDividerActions({ divider, shown, share, setShare })
  );
  return (
    <SplitView className={className} share={share} split={shown}>
      {list}
      {shown ? (
        <SplitViewDivider
          aria-controls={paneId}
          aria-label="Resize the reading pane"
          onReset={() => setShare(PANE_SHARE.first)}
          onShare={setShare}
          ref={divider}
          share={share}
        />
      ) : null}
      {pane}
      {inPlace}
    </SplitView>
  );
}
