import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import {
  createContext,
  type ReactNode,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import type { Ask } from "@/data/document-read";
import { useAskAnswer } from "@/data/inbox/answer";
import { AskAnswerForm, AskDecline } from "@/parts/ask-answer";
import { ActorRef } from "@/parts/refs";

const useAnswerActions = defineActions(
  appCatalog,
  "document-ask",
  ({ ready, submit }: { ready: boolean; submit: () => void }) => ({
    answer: { enabled: ready, run: submit },
  })
);

/** Which open ask the shared Send answer acts on, and what each ask tells it. */
interface AskFocus {
  readonly current: string | undefined;
  readonly take: (id: string) => void;
  readonly report: (id: string, ready: boolean) => void;
  readonly forms: Map<string, HTMLFormElement>;
}

const AskFocusContext = createContext<AskFocus | undefined>(undefined);

/**
 * A document's open asks under one Send answer command, since a command is mounted once: it
 * answers the ask whose section last took focus, by its key or by that ask's own disc, and none
 * until one has. A disabled disc takes no click, so leaving an ask keeps it the current one.
 */
export function DocumentAsks({ children }: { children: ReactNode }): ReactNode {
  const [current, setCurrent] = useState<string>();
  const [readiness, setReadiness] = useState<{ id: string; ready: boolean }>();
  const [forms] = useState(() => new Map<string, HTMLFormElement>());
  const ready = readiness !== undefined && readiness.id === current && readiness.ready;
  useRegisterCommands(
    appCatalog,
    "document-ask",
    useAnswerActions({
      ready,
      submit: () => (current === undefined ? undefined : forms.get(current)?.requestSubmit()),
    })
  );
  const focus = useMemo<AskFocus>(
    () => ({
      current,
      take: setCurrent,
      report: (id, next) => setReadiness({ id, ready: next }),
      forms,
    }),
    [current, forms]
  );
  return <AskFocusContext.Provider value={focus}>{children}</AskFocusContext.Provider>;
}

/**
 * An open ask in a document's text: its question, the line it quotes as muted text set in with no
 * line (SU2), who asked and when, and the Inbox's own answer form, its options as rows in one box
 * (SU3) and its note in the message box with the send inside. "Decline to answer" sits under it.
 * It is part of the text, so it is no card. It sits under `DocumentAsks`, whose Send it shares.
 */
export function DocumentAsk({ ask }: { ask: Ask }): ReactNode {
  const focus = useContext(AskFocusContext);
  if (focus === undefined) throw new Error("DocumentAsk is drawn under DocumentAsks");
  const answer = useAskAnswer(ask);
  const questionId = useId();
  const quote = ask.anchor?.quote?.trim();
  const { current, report, forms, take } = focus;
  const mine = current === ask.id;
  useLayoutEffect(() => {
    if (mine) report(ask.id, answer.ready);
  }, [mine, report, ask.id, answer.ready]);
  return (
    <section
      aria-labelledby={questionId}
      className="my-6 flex flex-col gap-3"
      data-slot="document-ask"
      onFocus={() => take(ask.id)}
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
        formRef={(form) => {
          if (form === null) forms.delete(ask.id);
          else forms.set(ask.id, form);
        }}
        send={
          <CommandButton
            className="size-7 rounded-full disabled:bg-avatar disabled:opacity-100"
            commandId="document-ask.answer"
            data-hit-area
            loading={mine && answer.sending}
            showIfDisabled
            size="icon-sm"
            variant="default"
          />
        }
      />
      <AskDecline ask={ask} />
    </section>
  );
}
