import { ListRow, ListRowDisc } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Badge } from "@legion/ui/components/badge";
import { Time } from "@legion/ui/components/time";
import { CheckCheckIcon, CircleCheckIcon, ReplyIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

import { type AnsweredRow, useAnsweredByYou } from "@/data/inbox/answers";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ReadView } from "@/parts/read-view";
import { AskLink, DocumentLink, DocumentRef, IssueRef } from "@/parts/refs";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";

const TABS = [
  { label: "Open", link: <PageLink page={routes.inbox.home} />, current: false },
  { label: "Answered", link: <PageLink page={routes.inbox.answers} />, current: true },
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
      leading={
        <ListRowDisc>
          <Icon aria-hidden className="size-4" />
        </ListRowDisc>
      }
      render={ownerLink(row)}
      title={
        <>
          {owner === undefined ? null : <span className="mr-2 text-muted-foreground">{owner}</span>}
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
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        count={answered.state === "ready" ? answered.data.rows.length : undefined}
        tabs={TABS}
        title="Inbox"
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <ReadView
          empty={
            <EmptyState
              description="Each answer you give and each reply you write on an ask shows here."
              icon={<CheckCheckIcon />}
              title="Nothing answered yet"
            />
          }
          isEmpty={(data) => data.rows.length === 0}
          lines={2}
          noun="your answers"
          read={answered}
        >
          {({ rows, more, fetchingMore }) => (
            <ListView
              aria-label="Answered by you"
              groups={[
                {
                  key: "answers",
                  rows: rows.map((row) => ({
                    key: row.id,
                    node: <AnsweredRowView now={now} row={row} />,
                  })),
                  // The server does not say how many are left: a page reads up to 50.
                  more:
                    more === undefined ? undefined : { loading: fetchingMore, onShowMore: more },
                },
              ]}
            />
          )}
        </ReadView>
      </div>
    </section>
  );
}
