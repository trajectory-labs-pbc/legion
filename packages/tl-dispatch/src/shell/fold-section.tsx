import { Button } from "@legion/ui/components/button";
import { FoldMark } from "@legion/ui/components/fold-mark";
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
          className="group/fold gap-2"
          onClick={() => toggleSidebarFold(heading)}
          size="xs"
          variant="ghost"
        >
          {/* The rows' 16 px leading slot, so the heading's label starts at their labels' x. */}
          <span className="flex size-4 shrink-0 items-center justify-center">
            <FoldMark />
          </span>
          {heading}
        </Button>
      </Heading>
      {open ? <div id={bodyId}>{children}</div> : null}
    </section>
  );
}
