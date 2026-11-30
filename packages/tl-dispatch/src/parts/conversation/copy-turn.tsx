import { CopyButton } from "@legion/ui/components/copy-button";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";
import { useNotices } from "@/stores/notices";

/** Puts a turn's text on the clipboard, and a toast says so, as the record's copies do (KB5).
 *  24 px, the gap between two turns, where the row under a turn sits. */
export function CopyTurn({ text }: { text: string }): ReactNode {
  const copied = (took: boolean) => {
    const say = useNotices.getState().say;
    if (took) say("Copied message");
    else say("Could not copy. Select the text and copy it.", true);
  };
  return (
    <LabelTooltip label="Copy">
      <CopyButton label="Copy message" onCopied={copied} text={text} />
    </LabelTooltip>
  );
}
