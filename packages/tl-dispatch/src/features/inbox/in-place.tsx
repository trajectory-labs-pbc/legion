import { Button } from "@legion/ui/components/button";
import { headerBarClass, headerEndClass } from "@legion/ui/lib/header-styles";
import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode, RefObject } from "react";

import { CommandButton } from "@/commands/command-button";

/** The row read in the list's place below 1024 px: under the page header's 44 px bar, with the
 *  way back to the list and the previous and next rows. Upstream's pane scrolls under the bar. */
export function InPlaceReading({
  children,
  onBack,
  paneRef,
}: {
  children: ReactNode;
  onBack: () => void;
  paneRef: RefObject<HTMLElement | null>;
}): ReactNode {
  return (
    <section
      aria-label="Reading pane"
      className="flex min-h-0 min-w-0 flex-col"
      data-inbox-pane=""
      ref={paneRef}
    >
      <div className={headerBarClass}>
        <Button
          aria-label="Back to the Inbox list"
          className="-ml-2"
          onClick={onBack}
          size="sm"
          variant="ghost"
        >
          <ChevronLeftIcon aria-hidden="true" data-icon="inline-start" />
          Inbox
        </Button>
        <div className={headerEndClass}>
          <CommandButton commandId="inbox.previous-row" showIfDisabled size="icon-sm" />
          <CommandButton commandId="inbox.next-row" showIfDisabled size="icon-sm" />
        </div>
      </div>
      <div className="min-h-0 flex-1 p-3">{children}</div>
    </section>
  );
}
