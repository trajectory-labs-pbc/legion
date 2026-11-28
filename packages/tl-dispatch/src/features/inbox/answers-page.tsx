import { ListRow } from "@legion/ui/blocks/list-row";
import { EmptyState } from "@legion/ui/blocks/states";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import { Time } from "@legion/ui/components/time";
import { CheckCheckIcon, CircleCheckIcon, ReplyIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { type AnsweredRow, useAnsweredByYou } from "@/data/inbox/answers";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { AskLink, DocumentLink, DocumentRef, IssueRef } from "@/parts/refs";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";
import { InboxListBoundary } from "./list-states";

const TABS = [
  { label: "Inbox", link: <PageLink page={routes.inbox.home} />, current: false },
  { label: "Answered by you", link: <PageLink page={routes.inbox.answers} />, current: true },
];

/** The ask's own place, which the whole row links to: its issue's ask, or its document. */
function ownerLink({ owner, askId }: AnsweredRow): ReactElement | undefined {
  if (owner === undefined) return undefined;
  if ("issue" in owner) {
    return <AskLink askId={askId} issueKey={owner.issue} />;
  }
  return <DocumentLink project={owner.project} slug={owner.slug} />;
}

/** One answer or reply: the question, what the reader said, and when; the row opens the ask. */
function AnsweredRowView({ row, now }: { row: AnsweredRow; now: Date }): ReactNode {
  const Icon = row.kind === "reply" ? ReplyIcon : CircleCheckIcon;
  // Plain: the row is the link.
  const owner =
    row.owner === undefined ? undefined : "issue" in row.owner ? (
      <IssueRef issueKey={row.owner.issue} plain />
    ) : (
      <DocumentRef name={row.owner.name} plain project={row.owner.project} slug={row.owner.slug} />
    );
  return (
    <ListRow
      description={`${row.kind === "reply" ? "Replied" : "Answered"}: ${row.said}`}
      descriptionEnd={<Time now={now} value={row.at} />}
      end={row.replaced ? <Badge variant="muted">Changed since</Badge> : undefined}
      leading={<Icon aria-hidden className="size-4 text-muted-foreground" />}
      render={ownerLink(row)}
      title={
        <>
          {owner === undefined ? null : <span className="mr-1 text-muted-foreground">{owner}</span>}
          <span>{row.question}</span>
        </>
      }
    />
  );
}

/** `/answers`: every answer the reader gave and every reply they wrote on an ask, newest first,
 *  as rows of the Inbox's kind. */
export function AnswersPage(): ReactNode {
  useDocumentTitle("Answered by you · Dispatch");
  const answered = useAnsweredByYou();
  const now = new Date();
  const empty =
    answered.state === "ready" && answered.data.rows.length === 0 ? (
      <EmptyState
        description="Each answer you give and each reply you write on an ask shows here."
        icon={<CheckCheckIcon />}
        title="Nothing answered yet"
      />
    ) : null;
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader tabs={TABS} title="Answered by you" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <InboxListBoundary empty={empty} read={answered}>
          {answered.state === "ready" ? (
            <>
              {answered.data.rows.map((row) => (
                <AnsweredRowView key={row.id} now={now} row={row} />
              ))}
              {answered.data.more === undefined ? null : (
                <div className="flex justify-center p-3">
                  <Button
                    loading={answered.data.fetchingMore}
                    onClick={answered.data.more}
                    size="sm"
                    variant="outline"
                  >
                    Show more
                  </Button>
                </div>
              )}
            </>
          ) : null}
        </InboxListBoundary>
      </div>
    </section>
  );
}
