import { Pane } from "@legion/ui/blocks/pane";
import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Button } from "@legion/ui/components/button";
import { Checkbox } from "@legion/ui/components/checkbox";
import { InputGroup, InputGroupAddon, InputGroupTextarea } from "@legion/ui/components/input-group";
import { RadioGroup, RadioGroupItem } from "@legion/ui/components/radio-group";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useRef } from "react";

import { type CommandState, defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type AskAnswer, useAskAnswer } from "@/data/inbox/answer";
import { type InboxListRow, type RowOwner, rowFacts, rowOwner } from "@/data/inbox/row";
import { usePlainRowText } from "@/data/inbox/row-words";
import { Markdown } from "@/parts/markdown";
import { PriorityBars } from "@/parts/priority";
import { ActorRef, IssueRef } from "@/parts/refs";

import { OwnerRef } from "./owner-ref";

type AskRow = Extract<InboxListRow, { kind: "ask" }>;
type ThreadRow = Extract<InboxListRow, { kind: "thread" }>;

const useAskActions = defineActions(
  appCatalog,
  "inbox-ask",
  ({ ready, submit }: { ready: boolean; submit: () => void }): { answer: CommandState } => ({
    answer: { enabled: ready, run: submit },
  })
);

/** The pane's frame: the owner and the close in a 44 px bar, the record's title, its properties,
 *  its body, and its actions at the foot. */
function PaneFrame({
  owner,
  kind,
  title,
  properties,
  children,
  actions,
}: {
  owner: ReactNode;
  kind: string;
  title: ReactNode;
  properties: ReactNode;
  children: ReactNode;
  /** The foot's buttons; none draws no foot. */
  actions?: ReactNode;
}): ReactNode {
  return (
    <Pane
      aria-label="Reading pane"
      // As wide as its column and no wider, so a phone's sheet keeps every part on the screen.
      className="min-w-0 flex-1"
      close={<CommandButton commandId="record-list.close-peek" size="icon-sm" />}
      context={
        // One line: the owner shrinks and is cut, and the kind stays whole after it.
        <span className="flex min-w-0 items-center" data-slot="pane-context">
          {owner === undefined ? null : <span className="flex min-w-0 truncate">{owner}</span>}
          <span className="shrink-0 whitespace-pre">
            {owner === undefined ? null : " · "}
            {kind}
          </span>
        </span>
      }
      foot={actions}
      properties={<PropertiesPanel stacked>{properties}</PropertiesPanel>}
      title={title}
    >
      {children}
    </Pane>
  );
}

/** The ask's options, one row each: a radio for one choice, a box for several. */
function Options({ answer }: { answer: AskAnswer }): ReactNode {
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

/** An open ask: its question, its options, and its answer box, the chat's message box, with Send
 *  answer, the pane's one primary, as a disc inside it; the pane has no foot. */
function AskPane({ row, onAnswered }: { row: AskRow; onAnswered: (id: string) => void }) {
  const facts = rowFacts(row);
  const { title, markdown, reads } = usePlainRowText(row);
  const owner = rowOwner(row);
  const answer = useAskAnswer(row.ask, onAnswered);
  // The key and the button submit the form, so upstream's submit decides what a typed question is.
  const form = useRef<HTMLFormElement>(null);
  useRegisterCommands(
    appCatalog,
    "inbox-ask",
    useAskActions({ ready: answer.ready, submit: () => form.current?.requestSubmit() })
  );
  const { ask } = row;
  return (
    <PaneFrame
      kind={facts.kindLabel}
      owner={owner === undefined ? undefined : <OwnerRef owner={owner} />}
      properties={
        <>
          <Property label="From">
            <ActorRef actor={ask.author} variant="chip" />
          </Property>
          {owner?.kind === "issue" ? (
            <Property label="Issue">
              <IssueRef issueKey={owner.key} title={ask.issue?.title} variant="chip" />
            </Property>
          ) : null}
          {facts.kind === "ask" ? (
            <Property label="Urgency">
              <PriorityBars label={facts.urgency.label} rank={{ urgency: facts.urgency.value }} />
              {facts.urgency.label}
            </Property>
          ) : null}
          <Property label="Priority">{facts.priority.label}</Property>
          <Property label="Asked">
            <Time now={new Date()} value={new Date(ask.created_at)} />
          </Property>
        </>
      }
      title={title}
    >
      {reads}
      <Markdown
        markdown={markdown.markdown}
        size="reading"
        source={markdown.source}
        tree={markdown.tree}
      />
      <form className="contents" onSubmit={answer.submit} ref={form}>
        <Options answer={answer} />
        {/* The chat's message box: the muted fill, the border's 1 px edge, the large corner. */}
        <InputGroup className="rounded-xl border-border bg-muted" edgeFocus>
          <InputGroupTextarea
            aria-label="Note"
            className="px-3 pt-3"
            onChange={(event) => answer.setNote(event.target.value)}
            placeholder={answer.notePlaceholder}
            rows={3}
            value={answer.note}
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
              <CommandButton
                className="size-7 rounded-full disabled:bg-avatar disabled:opacity-100"
                commandId="inbox-ask.answer"
                data-hit-area
                loading={answer.sending}
                showIfDisabled
                size="icon-sm"
                variant="default"
              />
            )}
          </InputGroupAddon>
        </InputGroup>
        {answer.failure === undefined ? null : (
          <p className={cn(textVariants({ size: "caption" }), "text-danger")} role="alert">
            {answer.failure}
          </p>
        )}
      </form>
    </PaneFrame>
  );
}

/** The foot's one button for what a thread belongs to (IV3). */
const OPEN_OWNER: Record<RowOwner["kind"], string> = {
  issue: "Open issue",
  document: "Open document",
  agent: "Open conversation",
};

/** A thread: its subject, the newest reply as a quiet block (SU3), and at the foot the way to
 *  what it belongs to; a thread that belongs to nothing has no foot. */
function ThreadPane({ row }: { row: ThreadRow }) {
  const facts = rowFacts(row);
  const { title, reads } = usePlainRowText(row);
  const owner = rowOwner(row);
  const { thread } = row;
  return (
    <PaneFrame
      actions={
        owner === undefined ? undefined : (
          <CommandButton
            commandId="record-list.open-page"
            label={OPEN_OWNER[owner.kind]}
            showKey
            size="sm"
            variant="outline"
          />
        )
      }
      kind={facts.kindLabel}
      owner={owner === undefined ? undefined : <OwnerRef owner={owner} />}
      properties={
        <>
          <Property label="From">
            <ActorRef actor={thread.reply.author} variant="chip" />
          </Property>
          <Property label="Unread">{thread.unread_count}</Property>
          <Property label="Last reply">
            <Time now={new Date()} value={new Date(thread.reply.created_at)} />
          </Property>
        </>
      }
      title={title}
    >
      {reads}
      <div className="flex flex-col gap-1 rounded-md bg-muted p-3">
        <span className={textVariants({ size: "caption", tone: "muted" })}>Newest reply</span>
        <p className={textVariants()}>{thread.reply.first_line}</p>
      </div>
    </PaneFrame>
  );
}

/** The open row of the Inbox: an ask to answer, or a thread to read. */
export function InboxPane({
  row,
  onAnswered,
}: {
  row: InboxListRow;
  onAnswered: (id: string) => void;
}): ReactNode {
  return row.kind === "ask" ? (
    <AskPane key={row.ask.id} onAnswered={onAnswered} row={row} />
  ) : (
    <ThreadPane key={row.thread.thread_id} row={row} />
  );
}
