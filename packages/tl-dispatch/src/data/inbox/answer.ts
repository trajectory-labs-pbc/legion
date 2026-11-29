import type { FormEvent } from "react";

import { api } from "@/upstream/api";
import type { Ask, InboxRow } from "@/upstream/contract";
import { useAskAnswerForm } from "@/upstream/logic/inbox";

type FormOptions = Parameters<typeof useAskAnswerForm>[0];

const answer: FormOptions["answer"] = (id, input, bounds) => api.answerAsk(id, input, bounds);
const createReply: FormOptions["createReply"] = (key, input, bounds) =>
  api.createComment(key, input, bounds);
const getAskThread: FormOptions["getAskThread"] = (id) => api.getAsk(id);

/** An ask's answer as the pane draws it: the options picked, the note, and the send. */
export interface AskAnswer {
  options: readonly { label: string; description: string | undefined }[];
  multiple: boolean;
  selected: readonly string[];
  pick: (label: string) => void;
  note: string;
  setNote: (text: string) => void;
  notePlaceholder: string;
  /** The answer can be sent as it stands. */
  ready: boolean;
  sending: boolean;
  /** Why the last answer failed, in the reader's words. */
  failure: string | undefined;
  /** Upstream's submit: sends the answer, or holds a typed question for the reader to choose. */
  submit: (event: FormEvent<HTMLFormElement>) => void;
  /** The note reads as a question and no option is picked, so the reader picks what it is. */
  questionChoice: boolean;
  sendAsAnswer: () => void;
  askBack: () => void;
  askingBack: boolean;
}

/**
 * Upstream's answer form for one ask, unchanged: the same draft, the same write, and the row
 * leaves the list at once. An Inbox row brings its thread; an ask read elsewhere, such as a
 * document's, reads its thread as upstream's card does. `onAnswered` runs once the server records
 * the answer.
 */
export function useAskAnswer(ask: InboxRow | Ask, onAnswered?: (id: string) => void): AskAnswer {
  const form = useAskAnswerForm({
    ask,
    answer,
    createReply,
    getAskThread,
    initialThread: "thread" in ask ? { ask, ...ask.thread } : undefined,
    onAnswered,
  });
  return {
    options: (form.displayedAsk.options ?? []).map((option) => ({
      label: option.label,
      description: option.description,
    })),
    multiple: form.displayedAsk.multiple,
    selected: form.selected,
    pick: form.selectRealOption,
    note: form.answerText,
    setNote: form.setAnswerText,
    notePlaceholder: form.answerPlaceholder,
    ready: form.canAnswer && !form.isSubmitting,
    sending: form.isSubmitting,
    failure: form.answerFailure?.message,
    submit: form.submit,
    questionChoice: form.questionChoice,
    sendAsAnswer: () => form.sendAnswer(form.answerText),
    askBack: form.sendClarification,
    askingBack: form.clarification.isPending,
  };
}
