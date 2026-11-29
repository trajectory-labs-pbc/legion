import type { FormEvent } from "react";

import { api } from "@/upstream/api";
import type { Ask, InboxRow } from "@/upstream/contract";
import { useAskAnswerForm } from "@/upstream/logic/inbox";
import { dispatchWritingBox } from "@/upstream/logic/refs";

import { type ReferenceDraft, useReferenceDraft } from "../reference-draft";

type FormOptions = Parameters<typeof useAskAnswerForm>[0];

const answer: FormOptions["answer"] = (id, input, bounds) => api.answerAsk(id, input, bounds);
const createReply: FormOptions["createReply"] = (key, input, bounds) =>
  api.createComment(key, input, bounds);
const getAskThread: FormOptions["getAskThread"] = (id) => api.getAsk(id);

const ANSWER_HINT = dispatchWritingBox("ask-answer", "ask-answer").hint;

/** An ask's answer as the pane draws it: the options picked, the note, and the send. */
export interface AskAnswer {
  options: readonly { label: string; description: string | undefined }[];
  multiple: boolean;
  selected: readonly string[];
  pick: (label: string) => void;
  /** The note in the box, with the composer's reference picker; its Markdown is upstream's
   *  draft, which the send reads. */
  note: ReferenceDraft;
  /** Upstream's line on the note's references: how each door opens, and who a pick tells. */
  noteHint: string;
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
  const note = useReferenceDraft({
    issueKey: form.displayedAsk.issue_key ?? undefined,
    // The document the ask was asked on, whose components the picker offers, as upstream's card
    // reads it: the Inbox row's document, else the one the ask is anchored to.
    project: (("document" in ask ? ask.document : undefined) ?? form.displayedAsk.anchor_artifact)
      ?.project,
    value: form.answerText,
    onChange: (written) => {
      form.setAnswerText(written);
      // A changed note is asked again whether it is a question, as upstream's card does.
      form.setQuestionChoice(false);
    },
  });
  return {
    options: (form.displayedAsk.options ?? []).map((option) => ({
      label: option.label,
      description: option.description,
    })),
    multiple: form.displayedAsk.multiple,
    selected: form.selected,
    pick: form.selectRealOption,
    note,
    noteHint: ANSWER_HINT,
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
