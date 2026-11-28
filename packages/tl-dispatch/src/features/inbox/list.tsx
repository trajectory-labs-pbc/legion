import { GroupHeader } from "@legion/ui/blocks/group-header";
import { Button } from "@legion/ui/components/button";
import { type ReactNode, useState } from "react";

import {
  groupShowsUrgency,
  type InboxGroup,
  type InboxGrouping,
  type InboxList,
  NEEDS_YOU_GROUP_KEY,
  nextPageSize,
  pageOfRows,
} from "@/data/inbox/list";
import { type InboxRowFacts, rowFacts, rowOwner } from "@/data/inbox/row";
import { usePlainRowText } from "@/data/inbox/row-words";
import { List, type ListGroup } from "@/parts/list";
import { NeedsYouMark } from "@/parts/needs-you";
import { OwnerRef } from "./owner-ref";
import { InboxRowView } from "./row";

/** Where the list's pointer and keys stand: the highlighted row, the open one, and the folds. */
export interface ListCursor {
  highlighted: string | undefined;
  open: string | undefined;
  onHighlight: (id: string) => void;
  onOpen: (id: string) => void;
  folded: ReadonlySet<string>;
  onFold: (key: string) => void;
}

/** A group's header: on the reader's own list, "Needs you" names itself and carries the mark
 *  in place of the count (R3). */
function InboxGroupHeader({
  group,
  own,
  open,
  onOpenChange,
}: {
  group: InboxGroup;
  own: boolean;
  open: boolean;
  onOpenChange: () => void;
}): ReactNode {
  const mark = own && group.key === NEEDS_YOU_GROUP_KEY;
  return (
    <GroupHeader
      count={mark ? undefined : group.rows.length}
      onOpenChange={onOpenChange}
      open={open}
      title={
        mark ? (
          <span className="flex items-center gap-2">
            {group.label}
            <NeedsYouMark count={group.rows.length} />
          </span>
        ) : (
          group.label
        )
      }
    />
  );
}

/** A row, its stored markdown read as plain words; the whole row opens it (LR4). */
function PlainInboxRow({
  row,
  facts,
  now,
  urgencyShown,
  cursor,
}: {
  row: InboxGroup["rows"][number];
  facts: InboxRowFacts;
  now: Date;
  urgencyShown: boolean;
  cursor: ListCursor;
}): ReactNode {
  const { title, preview, reads } = usePlainRowText(row);
  const owner = rowOwner(row);
  const open = cursor.open === facts.id;
  return (
    <>
      {reads}
      <InboxRowView
        aria-current={open ? "true" : undefined}
        data-highlighted={cursor.highlighted === facts.id ? "" : undefined}
        data-inbox-row={facts.id}
        data-record-id={facts.id}
        facts={facts}
        now={now}
        onPointerMove={() => {
          if (cursor.highlighted !== facts.id) cursor.onHighlight(facts.id);
        }}
        // Plain: the row is a button.
        owner={owner === undefined ? undefined : <OwnerRef owner={owner} plain />}
        preview={preview}
        render={<button onClick={() => cursor.onOpen(facts.id)} type="button" />}
        title={title}
        urgencyShown={urgencyShown}
      />
    </>
  );
}

/**
 * The list's groups, each under its 36 px sticky header, which folds it; the folds are kept, and
 * Later starts folded. A group draws 50 rows, and each Show more 50 more, as upstream's does.
 */
export function InboxGroups({
  list,
  grouping,
  cursor,
}: {
  list: InboxList;
  grouping: InboxGrouping;
  cursor: ListCursor;
}): ReactNode {
  const now = new Date(list.now);
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));
  const groups = list.groups.map((group): ListGroup => {
    const open = !cursor.folded.has(group.key) || group.label === undefined;
    const { drawn, held } = pageOfRows(open ? group.rows : [], pages.get(group.key) ?? 1);
    const urgencyShown = !groupShowsUrgency(grouping, group.key);
    return {
      key: group.key,
      header:
        group.label === undefined ? undefined : (
          <InboxGroupHeader
            group={group}
            onOpenChange={() => cursor.onFold(group.key)}
            open={open}
            own={list.own}
          />
        ),
      rows: drawn.map((row) => {
        const facts = rowFacts(row);
        return {
          key: facts.id,
          node: (
            <PlainInboxRow
              cursor={cursor}
              facts={facts}
              now={now}
              row={row}
              urgencyShown={urgencyShown}
            />
          ),
        };
      }),
      end:
        held === 0 ? undefined : (
          <Button
            className="w-full justify-start rounded-none px-3 text-muted-foreground"
            onClick={() => showMore(group.key)}
            size="lg"
            variant="ghost"
          >
            Show {nextPageSize(held)} more
            {group.label === undefined ? "" : ` in ${group.label}`}
          </Button>
        ),
    };
  });
  return <List groups={groups} label="Inbox" onShowMore={showMore} />;
}
