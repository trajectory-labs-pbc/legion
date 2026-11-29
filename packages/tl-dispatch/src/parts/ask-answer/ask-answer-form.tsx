import { Button } from "@legion/ui/components/button";
import { Checkbox } from "@legion/ui/components/checkbox";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@legion/ui/components/input-group";
import { RadioGroup, RadioGroupItem } from "@legion/ui/components/radio-group";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, type Ref, useId } from "react";

import type { AskAnswer } from "@/data/inbox/answer";
import { useReferenceField } from "@/parts/conversation";

/** The ask's options, one row each in one quiet box (SU3): a radio for one choice, a box for
 *  several. */
function AskOptions({ answer }: { answer: AskAnswer }): ReactNode {
  if (answer.options.length === 0) return null;
  const rows = answer.options.map((option) => {
    const picked = answer.selected.includes(option.label);
    return (
      // biome-ignore lint/a11y/noLabelWithoutControl: the option's radio or box sits inside the label
      <label
        className="flex items-start gap-3 rounded-md px-3 py-2 hover:bg-secondary data-picked:bg-row-selected"
        data-picked={picked ? "" : undefined}
        key={option.label}
      >
        <span className="flex h-5 items-center">
          {answer.multiple ? (
            <Checkbox checked={picked} onCheckedChange={() => answer.pick(option.label)} />
          ) : (
            <RadioGroupItem value={option.label} />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className={textVariants({ weight: "medium" })}>{option.label}</span>
          {option.description === undefined ? null : (
            <span className={textVariants({ size: "caption", tone: "muted" })}>
              {option.description}
            </span>
          )}
        </span>
      </label>
    );
  });
  const list = "flex flex-col rounded-lg border border-border p-1";
  return answer.multiple ? (
    <fieldset aria-label="Options" className={list}>
      {rows}
    </fieldset>
  ) : (
    <RadioGroup
      aria-label="Options"
      className={cn(list, "gap-0")}
      onValueChange={(value) => {
        if (typeof value === "string") answer.pick(value);
      }}
      value={answer.selected[0] ?? null}
    >
      {rows}
    </RadioGroup>
  );
}

/**
 * An open ask's answer, the one form the Inbox and a document draw: its options, and its note in
 * the chat's message box with the send inside it. A note that reads as a question asks the reader
 * what it is, "Send as answer" or "Ask back", in the send's place. The form submits through
 * upstream's own submit, so a key or a button that submits it behaves the same.
 */
export function AskAnswerForm({
  answer,
  send,
  formRef,
}: {
  answer: AskAnswer;
  /** The send, a 28 px disc at the box's bottom right. */
  send: ReactNode;
  formRef?: Ref<HTMLFormElement>;
}): ReactNode {
  const { list, field } = useReferenceField(answer.note);
  const hintId = useId();
  return (
    // One form, its options and its box 12 px apart wherever it is drawn: a document's ask, the
    // Inbox pane.
    <form className="flex flex-col gap-3" onSubmit={answer.submit} ref={formRef}>
      <AskOptions answer={answer} />
      {/* The chat's message box: the muted fill, the border's 1 px edge, the large corner. The
          reference list `@`, `#` or `[[` opens stands above it, as over the composer. */}
      <div className="relative">
        {list}
        <InputGroup className="rounded-xl border-border bg-muted" edgeFocus>
          <InputGroupTextarea
            {...field}
            aria-describedby={hintId}
            aria-label="Note"
            className="px-3 pt-3"
            placeholder={answer.notePlaceholder}
            rows={3}
          />
          <InputGroupAddon
            align="block-end"
            className="flex-wrap justify-end max-xl:gap-4 [&_[data-variant=ghost]:hover]:bg-accent"
          >
            {answer.questionChoice ? (
              <>
                <Button
                  data-hit-area
                  disabled={answer.sending}
                  onClick={answer.sendAsAnswer}
                  size="sm"
                  variant="ghost"
                >
                  Send as answer
                </Button>
                <Button
                  data-hit-area
                  disabled={answer.sending}
                  loading={answer.askingBack}
                  onClick={answer.askBack}
                  size="sm"
                >
                  Ask back
                </Button>
              </>
            ) : (
              send
            )}
          </InputGroupAddon>
        </InputGroup>
      </div>
      <span className="sr-only" id={hintId}>
        {answer.noteHint}
      </span>
      {answer.failure === undefined ? null : (
        <p className={cn(textVariants({ size: "caption" }), "text-danger")} role="alert">
          {answer.failure}
        </p>
      )}
    </form>
  );
}
