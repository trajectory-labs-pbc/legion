import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { MegaphoneIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { type BroadcastRowFacts, useBroadcastLine, useBroadcasts } from "@/data/broadcasts";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { Markdown } from "@/parts/markdown";
import { ReadView } from "@/parts/read-view";
import { Peek, useRecordList } from "@/parts/record-list";
import { ActorRef, BroadcastLink } from "@/parts/refs";
import { ViewHeader } from "@/parts/view-header";
import { useDocumentTitle } from "@/upstream/shell";

import { BroadcastMark } from "./broadcast-mark";
import { agentsViews } from "./views";

/** A broadcast as one 36 px row (LR2): how far its answers came, as its glyph; its message's
 *  first line and how many answered; then who sent it as their 24 px face (RF1), a link of its own
 *  beside the row's (RF3), and when, the face before the time as on every row. Below 768 px it
 *  keeps the time alone. The whole row opens its page; the mode is on the peek and the page. */
function BroadcastRow({
  sent,
  now,
  highlighted,
  current,
  onHighlight,
}: {
  sent: BroadcastRowFacts;
  now: Date;
  highlighted: boolean;
  current: boolean;
  onHighlight: (id: string) => void;
}): ReactNode {
  const { line, reads } = useBroadcastLine(sent.body);
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={sent.id}
      end={
        <>
          {reads}
          <Text className="tabular-nums max-md:hidden" size="caption" tone="muted">
            {sent.answered}
          </Text>
        </>
      }
      highlighted={highlighted}
      leading={<BroadcastMark recipients={sent.recipients} replies={sent.replies} />}
      trailing={
        <>
          <span className="flex max-md:hidden">
            <ActorRef actor={sent.author} variant="avatar" />
          </span>
          <Time now={now} value={sent.at} />
        </>
      }
      onPointerMove={() => onHighlight(sent.id)}
      render={<BroadcastLink id={sent.id} />}
      title={line}
    />
  );
}

/** A broadcast in a peek over the list (IV3), under its page's title: who sent it, its mode, when
 *  and how many answered, then its message, and the way to its page with each recipient's copy. */
function BroadcastPeek({ sent, now }: { sent: BroadcastRowFacts; now: Date }): ReactNode {
  return (
    <Peek
      context="Broadcast"
      label={`Peek: ${sent.title}`}
      open={{ label: "Open broadcast" }}
      properties={
        <PropertiesPanel stacked>
          <Property label="From">
            <ActorRef actor={sent.author} variant="chip" />
          </Property>
          <Property label="Mode">{sent.mode}</Property>
          <Property label="Sent">
            <Time now={now} value={sent.at} />
          </Property>
          <Property label="Answers">{sent.answered}</Property>
        </PropertiesPanel>
      }
      testId="broadcast-peek"
      title={sent.title}
    >
      <Markdown
        markdown={sent.body.markdown}
        size="reading"
        surface="broadcast-sent-body"
        tree={sent.body.tree}
      />
    </Peek>
  );
}

/** The broadcasts as one list, with one highlight for the pointer and the keys, and the peek. */
function BroadcastList({ rows, item }: { rows: readonly BroadcastRowFacts[]; item?: string }) {
  const navigate = usePageNavigate();
  const peekRow = rows.find((row) => row.id === item);
  const peeked = peekRow?.id;
  const [now] = useState(() => new Date());
  const { highlighted, highlight } = useRecordList({
    ids: rows.map((row) => row.id),
    peeked,
    onOpen: (id) => navigate(routes.agents.broadcast, { params: { id } }),
    onPeek: (id) =>
      navigate(routes.agents.broadcasts, {
        search: id === undefined ? {} : { item: id },
        replace: true,
      }),
  });
  return (
    <div className="relative flex min-h-0 flex-1">
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <ListView
          aria-label="Broadcasts"
          groups={[
            {
              key: "broadcasts",
              rows: rows.map((sent) => ({
                key: sent.id,
                node: (
                  <BroadcastRow
                    current={sent.id === peeked}
                    highlighted={sent.id === highlighted}
                    now={now}
                    onHighlight={highlight}
                    sent={sent}
                  />
                ),
              })),
            },
          ]}
        />
      </div>
      {peekRow === undefined ? null : <BroadcastPeek now={now} sent={peekRow} />}
    </div>
  );
}

/**
 * `/agents/broadcasts`: every broadcast Dispatch has sent, newest first, one row each, so one sent
 * minutes ago is reachable again. It walks and opens as every list does (LR3, LR4): `j` and `k`
 * move the highlight, Enter opens the broadcast, Space peeks in `?item=`.
 */
export function BroadcastsPage(): ReactNode {
  useDocumentTitle("Broadcasts · Dispatch");
  const read = useBroadcasts();
  const { item } = usePageSearch(routes.agents.broadcasts);
  return (
    <section className="flex min-h-0 flex-1 flex-col" data-testid="broadcasts-page">
      <ViewHeader
        count={read.state === "ready" ? read.data.length : undefined}
        tabs={agentsViews("broadcasts")}
        title="Agents"
      />
      <ReadView
        empty={
          <EmptyState
            description="No broadcast has been sent from Dispatch yet."
            icon={<MegaphoneIcon />}
            title="No broadcasts"
          />
        }
        isEmpty={(rows) => rows.length === 0}
        noun="the broadcasts"
        read={read}
      >
        {(rows) => <BroadcastList item={item} rows={rows} />}
      </ReadView>
    </section>
  );
}
