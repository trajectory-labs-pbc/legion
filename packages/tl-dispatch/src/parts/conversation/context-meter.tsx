import { Button } from "@legion/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@legion/ui/components/popover";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

/**
 * How full the session's context window is, in the shape of shadcn's Context: a button with the
 * share, in the warning colour once the window is nearly full, which opens a panel of the tokens,
 * the window, a bar of the share, and what a filling window means. Escape or a press outside
 * closes the panel.
 */
export function ContextMeter({
  share,
  figures,
  near,
  advice,
}: {
  share: number;
  figures: string;
  near: boolean;
  advice: string;
}): ReactNode {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            aria-label={`Context window, ${share} percent used`}
            className={near ? "text-warning tabular-nums" : "tabular-nums"}
            size="sm"
            title={figures}
            variant="ghost"
          />
        }
      >
        {share}% context
      </PopoverTrigger>
      <PopoverContent align="end" className="flex flex-col gap-3" side="top">
        <PopoverHeader>
          <PopoverTitle>Context window</PopoverTitle>
          <PopoverDescription className="tabular-nums">
            {figures} · {share}%
          </PopoverDescription>
        </PopoverHeader>
        <span
          aria-label="Context used"
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={share}
          className="flex h-1.5 w-full overflow-hidden bg-track"
          role="progressbar"
        >
          <span
            className={near ? "block bg-warning" : "block bg-foreground"}
            style={{ width: `${share}%` }}
          />
        </span>
        <Text size="caption">{advice}</Text>
      </PopoverContent>
    </Popover>
  );
}
