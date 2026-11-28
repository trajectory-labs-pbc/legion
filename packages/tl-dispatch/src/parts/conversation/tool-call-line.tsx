import { FoldMark } from "@legion/ui/blocks/group-header";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@legion/ui/components/collapsible";
import { Spinner } from "@legion/ui/components/spinner";
import { Text } from "@legion/ui/components/text";
import { CheckIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";

export type ToolCallState = "running" | "done" | "failed";

const STATE_WORDS: Record<ToolCallState, string> = {
  running: "Running",
  done: "Done",
  failed: "Failed",
};

function StateMark({ state }: { state: ToolCallState }): ReactNode {
  if (state === "running") return <Spinner className="size-3.5" />;
  if (state === "failed") return <XIcon aria-hidden className="size-3.5 text-danger" />;
  return <CheckIcon aria-hidden className="size-3.5" />;
}

function Block({ label, text }: { label: string; text: string }): ReactNode {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Text size="caption" tone="muted">
        {label}
      </Text>
      <pre className="max-h-64 overflow-auto rounded-md bg-muted px-3 py-2 font-mono whitespace-pre-wrap wrap-anywhere">
        <Text size="caption">{text}</Text>
      </pre>
    </div>
  );
}

/**
 * A tool call as one quiet line on the message's left edge: the fold mark (LR7), its state, its
 * name and a short summary of its arguments, filled on hover. It opens to show what went in and
 * what came out.
 */
export function ToolCallLine({
  name,
  summary,
  state,
  input,
  output,
}: {
  name: string;
  summary: string;
  state: ToolCallState;
  input: string;
  /** What the tool returned; absent while it runs. */
  output?: string;
}): ReactNode {
  return (
    <Collapsible className="min-w-0" data-tool-state={state}>
      {/* Its hover is a fill in the highlight's shape (GP5), pulled out by its padding so the
          text keeps the message's edge: each part sets its own colour, so a colour on the line
          would change nothing a person sees. */}
      <CollapsibleTrigger className="group/fold -mx-1.5 flex w-[calc(100%+--spacing(3))] min-w-0 items-center gap-2 rounded-md px-1.5 py-0.5 text-left text-muted-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <FoldMark />
        <StateMark state={state} />
        <span className="sr-only">{STATE_WORDS[state]}: </span>
        <Text className="shrink-0 font-mono text-foreground" size="caption" weight="medium">
          {name}
        </Text>
        <Text className="min-w-0 truncate" size="caption" tone="muted">
          {summary}
        </Text>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2 pt-2 pl-6">
        <Block label="Input" text={input} />
        {output === undefined ? null : (
          <Block label={state === "failed" ? "Error" : "Output"} text={output} />
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
