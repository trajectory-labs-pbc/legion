import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { ArrowUpIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import type { Ask } from "@/data/document-read";
import { useAskAnswer } from "@/data/inbox/answer";
import { AskAnswerForm, AskDecline } from "@/parts/ask-answer";
import { ActorRef } from "@/parts/refs";

/**
 * An open ask in a document's text: its question, the line it quotes as muted text set in with no
 * line (SU2), who asked and when, and the Inbox's own answer form, its options as rows in one box
 * (SU3) and its note in the message box with the send inside. "Decline to answer" sits under it.
 * It is part of the text, so it is no card.
 */
export function DocumentAsk({ ask }: { ask: Ask }): ReactNode {
  const answer = useAskAnswer(ask);
  const questionId = useId();
  const quote = ask.anchor?.quote?.trim();
  return (
    <section
      aria-labelledby={questionId}
      className="my-6 flex flex-col gap-3"
      data-slot="document-ask"
    >
      <div className="flex flex-col gap-1">
        <Heading id={questionId} size="group">
          {ask.question}
        </Heading>
        <Text className="flex flex-wrap items-center gap-1" size="caption" tone="muted">
          <ActorRef actor={ask.author} variant="inline" /> asked{" "}
          <Time now={new Date()} value={new Date(ask.created_at)} />
        </Text>
      </div>
      {quote === undefined || quote === "" ? null : (
        <Text className="pl-4" render={<blockquote />} tone="muted">
          {quote}
        </Text>
      )}
      <AskAnswerForm
        answer={answer}
        send={
          <Button
            aria-label="Send answer"
            className="disabled:bg-avatar disabled:opacity-100"
            data-hit-area
            disabled={!answer.ready}
            loading={answer.sending}
            size="icon-disc"
            type="submit"
          >
            <ArrowUpIcon />
          </Button>
        }
      />
      <AskDecline ask={ask} />
    </section>
  );
}
