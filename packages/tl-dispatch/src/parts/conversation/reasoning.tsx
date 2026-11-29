import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@legion/ui/components/trace";
import { BrainIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { TurnMarkdown } from "./turn-markdown";

/**
 * The agent's reasoning as one step of its turn's trace (LV-27): "Thinking" with a spinner while
 * the turn still writes it, open so it reads as it comes, then "Thought". The reader's own fold
 * outranks that. Its text is muted and italic; a line with no text yet is the line alone.
 */
export function Reasoning({ text, thinking }: { text: string; thinking: boolean }): ReactNode {
  const [open, setOpen] = useState<boolean>();
  const line = (
    <TraceLine status={thinking ? "running" : undefined}>
      <TraceIcon>
        <BrainIcon />
      </TraceIcon>
      <TraceTitle>{thinking ? "Thinking" : "Thought"}</TraceTitle>
    </TraceLine>
  );
  if (text.trim() === "") return line;
  return (
    <TraceCollapsible onOpenChange={(next) => setOpen(next)} open={open ?? thinking}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent className="italic" data-testid="agent-reasoning">
        <TurnMarkdown surface="agent-turn-reasoning" text={text} />
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
