import { Button } from "@legion/ui/components/button";
import { ArrowDownIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The way back to the newest turn, shown while the reader has scrolled up. */
export function JumpToLatest({ onJump }: { onJump: () => void }): ReactNode {
  return (
    <Button onClick={onJump} size="sm" variant="outline">
      <ArrowDownIcon aria-hidden data-icon="inline-start" />
      Jump to latest
    </Button>
  );
}
