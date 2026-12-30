import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import type { ReactNode } from "react";

import { AgentIcon } from "@/commands/icons";
import type { IssueHolder } from "@/data/issues/fields";

/** Who holds an issue as a small avatar: the agent glyph, or a person's initial. `label` is what a
 *  reader hears; left out where the holder's name stands beside it. */
export function HolderMark({ holder, label }: { holder: IssueHolder; label?: string }): ReactNode {
  return (
    <span
      className="flex shrink-0"
      data-holder={holder.kind}
      {...(label === undefined ? { "aria-hidden": true } : { "aria-label": label, role: "img" })}
    >
      <Avatar size="sm">
        <AvatarFallback>
          {holder.kind === "session" ? (
            <AgentIcon aria-hidden className="size-3.5" />
          ) : (
            holder.name.charAt(0).toUpperCase()
          )}
        </AvatarFallback>
      </Avatar>
    </span>
  );
}
