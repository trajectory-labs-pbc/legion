import { ListRow } from "@legion/ui/blocks/list-row";
import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordView } from "@legion/ui/blocks/record-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { listOutset } from "@legion/ui/lib/typography";
import type { ReactNode } from "react";

import {
  type BroadcastFacts,
  broadcastTitle,
  type RecipientFacts,
  type ReplyFacts,
  useBroadcast,
  useExcludedLine,
  useRecipientRepliesRead,
  useRecipientRetry,
} from "@/data/broadcasts";
import { RecordSkeleton } from "@/loading/page-skeleton";
import { usePageParams } from "@/navigation/hooks";
import { usePageState } from "@/navigation/page-state";
import { routes } from "@/navigation/routes";
import { Markdown } from "@/parts/markdown";
import { PageFailure } from "@/parts/read-view";
import { ActorRef, AgentLink, BroadcastBreadcrumb } from "@/parts/refs";
import { useDocumentTitle } from "@/upstream/shell";

import { CopyMark, copyWord } from "./broadcast-mark";

/** A reply in a recipient's thread, at the 14 px of a list (TY9). The recipient's head line
 *  already names the session and when it answered, so only a reply someone else wrote, such as
 *  the sender, says who and when. */
function Reply({
  reply,
  sessionId,
  now,
}: {
  reply: ReplyFacts;
  sessionId: string;
  now: Date;
}): ReactNode {
  const theirs = reply.author.kind === "session" && reply.author.id === sessionId;
  return (
    <Text className="flex flex-col gap-1" render={<article />}>
      {theirs ? null : (
        <Text className="flex flex-wrap items-center gap-1" size="caption" tone="muted">
          <ActorRef actor={reply.author} variant="inline" />
          <Time now={now} value={reply.at} />
        </Text>
      )}
      <Markdown
        markdown={reply.body.markdown}
        source={reply.body.source}
        surface="broadcast-recipient-reply"
        tree={reply.body.tree}
      />
    </Text>
  );
}

/** The sends again a copy is offered: each button, with why the session cannot take its mode
 *  under it, and under a send nobody carries, upstream's word on what a Retry does. */
function Retry({ recipient }: { recipient: RecipientFacts }): ReactNode {
  const retry = useRecipientRetry(recipient);
  if (recipient.retry.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {recipient.retry.map((offer) => (
          // Below 1280 px it keeps its 28 px, and the finger's 44 px is a box around it.
          <Button
            data-hit-area
            disabled={retry.pending || offer.unsupported !== undefined}
            key={offer.mode}
            loading={retry.pending}
            onClick={() => retry.run(offer.mode)}
            size="sm"
            variant="outline"
          >
            {offer.label}
          </Button>
        ))}
      </div>
      {recipient.retry.map((offer) =>
        offer.unsupported === undefined ? null : (
          <Text key={offer.mode} render={<p />} size="caption" tone="muted">
            {offer.unsupported}
          </Text>
        )
      )}
      {recipient.strandedGuidance === undefined ? null : (
        <Text render={<p />} size="caption" tone="muted">
          {recipient.strandedGuidance}
        </Text>
      )}
      {retry.failure === undefined ? null : (
        <Text render={<p />} role="alert" size="caption" tone="danger">
          {retry.failure.text}
        </Text>
      )}
    </div>
  );
}

/** One recipient: its one head line (what became of its copy as a glyph and a word, its session,
 *  when), then, for a copy that failed, upstream's line on why, its earlier attempts, the sends
 *  again it is offered, and its replies, which this marks read as upstream does (IV7). */
function Recipient({
  recipient,
  name,
  now,
}: {
  recipient: RecipientFacts;
  name: string;
  now: Date;
}): ReactNode {
  useRecipientRepliesRead(recipient);
  const trouble = recipient.state === "failed" || recipient.state === "unsent";
  return (
    <li aria-label={name} className="flex flex-col" data-testid="broadcast-recipient">
      <div className={listOutset}>
        <ListRow
          end={
            <>
              <Text size="caption" tone="muted">
                {copyWord(recipient.state)}
              </Text>
              {recipient.at === undefined ? null : <Time now={now} value={recipient.at} />}
            </>
          }
          leading={<CopyMark state={recipient.state} />}
          render={<AgentLink sessionId={recipient.sessionId} />}
          title={name}
        />
      </div>
      <div className="flex flex-col gap-2 pb-4 pl-6">
        {trouble ? (
          <Text render={<p />} size="caption" tone="danger">
            {recipient.status}
          </Text>
        ) : null}
        {recipient.earlier.map((line) => (
          <Text key={line} render={<p />} size="caption" tone="muted">
            {line}
          </Text>
        ))}
        <Retry recipient={recipient} />
        {recipient.replies.map((reply) => (
          <Reply key={reply.id} now={now} reply={reply} sessionId={recipient.sessionId} />
        ))}
      </div>
    </li>
  );
}

/** The broadcast's body: its message, the sessions the send left out, and its recipients. */
function BroadcastBody({ sent, names }: { sent: BroadcastFacts; names: (id: string) => string }) {
  const excluded = useExcludedLine(usePageState());
  const now = new Date();
  return (
    <>
      <Markdown
        markdown={sent.body.markdown}
        size="reading"
        surface="broadcast-sent-body"
        tree={sent.body.tree}
      />
      {excluded === undefined ? null : (
        <Text render={<p />} role="status" tone="danger">
          {excluded}
        </Text>
      )}
      <section aria-label="Recipients" className="flex flex-col gap-3">
        <Heading size="group">Recipients</Heading>
        {sent.recipients.length === 0 ? (
          <EmptyState description="This broadcast reached no agent." title="No recipients" />
        ) : (
          <ul className="flex flex-col">
            {sent.recipients.map((recipient) => (
              <Recipient
                key={recipient.sessionId}
                name={names(recipient.sessionId)}
                now={now}
                recipient={recipient}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/**
 * `/agents/broadcasts/:id`: one broadcast as a record. Its panel holds who sent it, its mode, when
 * and how many answered; its body holds the message, the sessions the send left out (handed over
 * by the composer that moved here, once), and each recipient as a row with what became of its
 * copy, the sends again a failed or stranded copy is offered, and its replies.
 */
export function BroadcastPage(): ReactNode {
  const { id } = usePageParams(routes.agents.broadcast);
  const read = useBroadcast(id);
  const title = read.state === "ready" ? broadcastTitle(read.data.recipients.length) : "Broadcast";
  useDocumentTitle(`${title} · Dispatch`);
  if (read.state === "loading")
    return <RecordSkeleton label="Loading the broadcast" side="panel" />;
  const header = <RecordHeader breadcrumb={<BroadcastBreadcrumb name={title} />} />;
  return (
    <section
      aria-label="Broadcast"
      className="flex min-h-0 flex-1 flex-col"
      data-testid="broadcast-page"
    >
      {read.state === "error" ? (
        <RecordView header={header}>
          <PageFailure fault={read} noun="this broadcast" one />
        </RecordView>
      ) : (
        <RecordView
          header={header}
          panel={
            <PropertiesPanel>
              <Property label="From">
                {/* Below 1024 px the property is itself a chip that takes its value's width, so the
                    ref does not pull left there: the pull would take its width from the text. */}
                <ActorRef actor={read.data.author} className="max-lg:first:ml-0" variant="chip" />
              </Property>
              <Property label="Mode">{read.data.mode}</Property>
              <Property label="Sent">
                <Time now={new Date()} value={read.data.at} />
              </Property>
              <Property label="Answers">{read.data.answered}</Property>
            </PropertiesPanel>
          }
          title={title}
        >
          <BroadcastBody names={read.data.name} sent={read.data} />
        </RecordView>
      )}
    </section>
  );
}
