import { CodeBlock, CodeBlockContent } from "@legion/ui/components/code-block";
import { Text } from "@legion/ui/components/text";
import {
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@legion/ui/components/trace";
import { WrenchIcon } from "lucide-react";
import type { ReactNode } from "react";

export type ToolState = "running" | "done" | "failed";

const STATE_WORDS: Record<ToolState, string> = {
  running: "Running",
  done: "Ran",
  failed: "Failed to run",
};

/** An empty object is a call with no arguments as much as an empty text is. */
const NO_ARGUMENTS = /^\s*(\{\s*\})?\s*$/;

function Block({ tool, label, text }: { tool: string; label: string; text: string }): ReactNode {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Text size="caption" tone="muted">
        {label}
      </Text>
      <CodeBlock size="sm">
        <CodeBlockContent aria-label={`${tool} ${label.toLowerCase()}`} className="max-h-64" wrap>
          {text}
        </CodeBlockContent>
      </CodeBlock>
    </div>
  );
}

/**
 * A tool call as one step of its turn's trace (LV-28): folded, its title says what ran and how it
 * went ("Ran bash bun test", "Failed to run read a.ts"), the tool and its command one muted mono
 * run, with a spinner while it runs and a red mark when it failed (LV-29). Below 1280 px the
 * finger's 44 px is a box drawn around the 28 px line (`data-hit-area`), not its height. It opens to what went in, "(no arguments)" for a call with none
 * (LV-30), and what came out.
 */
export function Tool({
  name,
  summary,
  state,
  input,
  output,
}: {
  name: string;
  summary: string;
  state: ToolState;
  input: string;
  /** What the tool returned; absent while it runs. */
  output?: string;
}): ReactNode {
  return (
    <TraceCollapsible data-tool-state={state}>
      <TraceCollapsibleTrigger data-hit-area>
        <TraceLine
          status={state === "running" ? "running" : state === "failed" ? "error" : undefined}
        >
          <TraceIcon>
            <WrenchIcon />
          </TraceIcon>
          <TraceTitle>
            {STATE_WORDS[state]}{" "}
            <span className="font-mono">{summary === "" ? name : `${name} ${summary}`}</span>
          </TraceTitle>
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Block
          label="Input"
          text={NO_ARGUMENTS.test(input) ? "(no arguments)" : input}
          tool={name}
        />
        {output === undefined ? null : (
          <Block label={state === "failed" ? "Error" : "Output"} text={output} tool={name} />
        )}
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}
