import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";

/** The way back to the newest turn, shown while the reader has scrolled up, with how many turns
 *  arrived since: the conversation's command, so its key and the palette run it too. */
export function JumpToLatest({ newCount }: { newCount: number }): ReactNode {
  return (
    <CommandButton
      commandId="conversation.jump-to-latest"
      label={newCount === 0 ? undefined : `Jump to latest · ${newCount} new`}
      size="sm"
    />
  );
}
