import { RecordSection } from "@legion/ui/blocks/record-section";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@legion/ui/ui/collapsible";
import { type ReactNode, useState } from "react";

import { askerOf, type OpenAsk } from "@/data/issue/questions";
import { NeedsYouMark } from "@/parts/needs-you";
import { AskCard } from "@/upstream/widgets/ask-card";
import { FoldMark } from "./fold-mark";

/** One question as one line, which opens to its answer form in place. */
function Question({ ask, now }: { ask: OpenAsk; now: Date }): ReactNode {
  return (
    <li className="border-b border-border last:border-b-0">
      <Collapsible>
        <CollapsibleTrigger className="group/fold flex min-h-list-row-1 w-full items-center gap-3 px-3 py-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
          <FoldMark />
          <span className={cn(textVariants({ weight: "medium" }), "min-w-0 flex-1 wrap-anywhere")}>
            {ask.question}
          </span>
          <Text className="shrink-0 max-md:hidden" size="caption" tone="muted">
            {askerOf(ask)}
          </Text>
          <Time now={now} value={new Date(ask.created_at)} />
        </CollapsibleTrigger>
        <CollapsibleContent className="border-t border-border px-3 pb-3">
          <AskCard ask={ask} frame="block" />
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

/** The issue's questions that wait on the reader, each answered where it stands. It comes first,
 *  because the work under it may wait on the answer, and in the one box of the page. */
export function Questions({ questions }: { questions: readonly OpenAsk[] }): ReactNode {
  const [now] = useState(() => new Date());
  if (questions.length === 0) return null;
  return (
    <RecordSection
      id="questions"
      meta={<NeedsYouMark count={questions.length} />}
      title="Questions for you"
    >
      <ul className="overflow-hidden rounded-lg border border-border">
        {questions.map((ask) => (
          <Question ask={ask} key={ask.id} now={now} />
        ))}
      </ul>
    </RecordSection>
  );
}
