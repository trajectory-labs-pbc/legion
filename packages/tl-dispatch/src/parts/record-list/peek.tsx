import { RecordHeader } from "@legion/ui/blocks/record-header";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { cn } from "cn";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";

/**
 * The peek (IV3): a 480 px column at the right of the list, under its own header, that scrolls on
 * its own; below 768 px it covers the list. It fades in (MO2). `end` sits beside the close button.
 */
export function Peek({
  title,
  leading,
  end,
  children,
}: {
  title: ReactNode;
  leading?: ReactNode;
  end?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return (
    <aside
      aria-label="Peek"
      className={cn(
        "flex flex-col overflow-y-auto border-border bg-card max-md:absolute max-md:inset-0 max-md:z-20 md:sticky md:top-0 md:max-h-dvh md:w-120 md:shrink-0 md:self-start md:border-l",
        panelMotion
      )}
      data-slot="peek"
    >
      <RecordHeader
        end={
          <>
            {end}
            <CommandButton commandId="record-list.close-peek" size="icon-sm" />
          </>
        }
        leading={leading}
        title={title}
      />
      {children}
    </aside>
  );
}
