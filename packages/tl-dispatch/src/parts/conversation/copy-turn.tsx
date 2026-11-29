import { Button } from "@legion/ui/components/button";
import { CopyIcon } from "lucide-react";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";
import { useNotices } from "@/stores/notices";

/** Puts a turn's text on the clipboard, and a toast says so, as the record's copies do (KB5).
 *  24 px, the gap between two turns, where the row under a turn sits. */
export function CopyTurn({ text }: { text: string }): ReactNode {
  const copy = () => {
    const say = useNotices.getState().say;
    navigator.clipboard.writeText(text).then(
      () => say("Copied message"),
      () => say("Could not copy. Select the text and copy it.", true)
    );
  };
  return (
    <LabelTooltip label="Copy">
      <Button aria-label="Copy message" onClick={copy} size="icon-xs" variant="ghost">
        <CopyIcon aria-hidden />
      </Button>
    </LabelTooltip>
  );
}
