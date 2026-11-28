import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Checkbox } from "@legion/ui/components/checkbox";
import { Heading, HeadingSection } from "@legion/ui/components/heading";
import { KbdSequence } from "@legion/ui/components/kbd";
import { RadioGroup, RadioGroupItem } from "@legion/ui/components/radio-group";
import { Textarea } from "@legion/ui/components/textarea";
import { Time } from "@legion/ui/components/time";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "cn";
import type { ReactNode } from "react";

import { type CommandState, defineActions } from "@/commands/actions";
import { appCatalog, type CommandId } from "@/commands/app-catalog";
import { CommandButton } from "@/commands/command-button";
import { useCommandShortcut } from "@/commands/use-command";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { type AskAnswer, useAskAnswer } from "@/data/inbox/answer";
import { type InboxListRow, rowFacts, rowOwner } from "@/data/inbox/row";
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
  (answer: AskAnswer): { answer: CommandState } => ({
    answer: { enabled: answer.ready, run: answer.send },
  })
);

/** A command's first key beside its button, so the primary action shows it at rest. */
function KeyHint({ commandId }: { commandId: CommandId }): ReactNode {
  const steps = useCommandShortcut(commandId);
  return steps === null ? null : <KbdSequence steps={steps} />;
}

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
  actions: ReactNode;
}): ReactNode {
  return (
    <section aria-label="Reading pane" className="flex min-h-0 flex-1 flex-col bg-card">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4">
        <span className={cn(textVariants({ tone: "muted" }), "flex min-w-0 items-center gap-1")}>
          {owner === undefined ? null : (
            <>
              {owner}
              <span aria-hidden>·</span>
            </>
          )}
          <span className="truncate">{kind}</span>
        </span>
        <CommandButton className="ml-auto" commandId="inbox-cursor.close" size="icon-sm" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-180 flex-col gap-5 px-6 py-5">
          <HeadingSection>
            <Heading size="page">{title}</Heading>
          </HeadingSection>
          <PropertiesPanel stacked>{properties}</PropertiesPanel>
          {children}
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-3">
        {actions}
      </div>
    </section>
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
        className="flex items-start gap-3 px-3 py-2.5 hover:bg-secondary data-picked:bg-muted"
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
  const list = "divide-y divide-border overflow-clip rounded-lg border border-border";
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

/** An open ask: its question, its options, a note, and Send answer, the pane's one primary. */
function AskPane({ row, onAnswered }: { row: AskRow; onAnswered: (id: string) => void }) {
  const facts = rowFacts(row);
  const { title, markdown, reads } = usePlainRowText(row);
  const owner = rowOwner(row);
  const answer = useAskAnswer(row.ask, onAnswered);
  useRegisterCommands(appCatalog, "inbox-ask", useAskActions(answer));
  const { ask } = row;
  return (
    <PaneFrame
      actions={
        <>
          {answer.failure === undefined ? null : (
            <p
              className={cn(textVariants({ size: "caption" }), "mr-auto text-danger")}
              role="alert"
            >
              {answer.failure}
            </p>
          )}
          <KeyHint commandId="inbox-ask.answer" />
          <CommandButton
            commandId="inbox-ask.answer"
            loading={answer.sending}
            showIfDisabled
            variant="default"
          />
        </>
      }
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
      <Options answer={answer} />
      <Textarea
        aria-label="Note"
        onChange={(event) => answer.setNote(event.target.value)}
        placeholder={answer.notePlaceholder}
        rows={3}
        value={answer.note}
      />
    </PaneFrame>
  );
}

/** A thread: its subject, the newest reply, and Open issue, the pane's one primary. */
function ThreadPane({ row }: { row: ThreadRow }) {
  const facts = rowFacts(row);
  const { title, reads } = usePlainRowText(row);
  const owner = rowOwner(row);
  const { thread } = row;
  return (
    <PaneFrame
      actions={
        <>
          <KeyHint commandId="inbox-cursor.open-page" />
          <CommandButton commandId="inbox-cursor.open-page" variant="default" />
        </>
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
      <div className="flex flex-col gap-1 rounded-lg bg-muted px-4 py-3">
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
