import { FoldMark } from "@legion/ui/blocks/group-header";
import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
import { type ReactNode, useId } from "react";
import { useUiPreferences } from "@/stores/ui-preferences";

/** A sidebar section under a heading that folds it; this browser keeps the fold. Its fold mark is
 *  the group header's: a chevron before the label, turned while open. */
export function FoldSection({ children, heading }: { children: ReactNode; heading: string }) {
  const open = !useUiPreferences((s) => s.sidebarFolds[heading]);
  const toggleSidebarFold = useUiPreferences((s) => s.toggleSidebarFold);
  const bodyId = useId();
  return (
    <section>
      <Heading className="pb-1" size="label" tone="muted">
        <Button
          aria-controls={open ? bodyId : undefined}
          aria-expanded={open}
          className="group/fold"
          onClick={() => toggleSidebarFold(heading)}
          size="xs"
          variant="ghost"
        >
          <FoldMark />
          {heading}
        </Button>
      </Heading>
      {open ? <div id={bodyId}>{children}</div> : null}
    </section>
  );
}
