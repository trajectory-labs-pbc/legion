import { Pane } from "@legion/ui/blocks/pane";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";

/** Where a peek sits (IV3): 480 px over the list at its right, and the whole list below 768 px. */
export const PEEK_PLACE = "absolute inset-y-0 right-0 z-20 w-120 max-w-full max-md:w-full";

/**
 * The peek (IV3): the record's `Pane` over the list, under the view header. It fades in (MO2).
 * `end` sits beside the close button.
 */
export function Peek({
  title,
  context,
  leading,
  end,
  properties,
  children,
}: {
  title: ReactNode;
  context?: ReactNode;
  leading?: ReactNode;
  end?: ReactNode;
  properties?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return (
    <Pane
      aria-label="Peek"
      className={cn(PEEK_PLACE, panelMotion)}
      close={<CommandButton commandId="record-list.close-peek" size="icon-sm" />}
      context={context}
      end={end}
      leading={leading}
      properties={properties}
      title={title}
    >
      {children}
    </Pane>
  );
}
