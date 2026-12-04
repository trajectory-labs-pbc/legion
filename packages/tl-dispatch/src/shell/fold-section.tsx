import { Button } from "@legion/ui/ui/button";
import { Heading } from "@legion/ui/ui/heading";
import { type ReactNode, useId } from "react";
import { FoldClosedIcon, FoldOpenIcon } from "@/commands/icons";
import { useUiPreferences } from "@/stores/ui-preferences";

/** A sidebar section under a heading that folds it; this browser keeps the fold. */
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
          onClick={() => toggleSidebarFold(heading)}
          size="xs"
          variant="ghost"
        >
          {heading}
          {open ? (
            <FoldOpenIcon aria-hidden data-icon="inline-end" />
          ) : (
            <FoldClosedIcon aria-hidden data-icon="inline-end" />
          )}
        </Button>
      </Heading>
      {open ? <div id={bodyId}>{children}</div> : null}
    </section>
  );
}
