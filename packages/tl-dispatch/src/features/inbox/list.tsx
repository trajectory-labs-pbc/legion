import { GroupHeader } from "@legion/ui/blocks/group-header";
import type { ReactNode } from "react";

import {
  groupGlyphField,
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
import { PriorityBars } from "@/parts/priority";
import { OwnerRef } from "./owner-ref";
import { InboxRowView, KindGlyph, RowSelectBox } from "./row";

/** Where the list's pointer and keys stand: the highlighted row, the open one, and the folds. */
export interface ListCursor {
  highlighted: string | undefined;
  open: string | undefined;
  onHighlight: (id: string) => void;
  onOpen: (id: string) => void;
  folded: ReadonlySet<string>;
  onFold: (key: string) => void;
  /** The marked rows, by id, which each row's box shows (LR6). */
  marked: ReadonlySet<string>;
  /** Whether a mark is on the page, so each row shows its box. */
  selecting: boolean;
  onMark: (id: string, on: boolean) => void;
}

/** The glyph a group's rows share, as its rows would draw it (LR7): an urgency's or a
 *  priority's bars, or a kind's icon. */
function groupGlyph(grouping: InboxGrouping, group: InboxGroup): ReactNode {
  const first = group.rows[0];
  const field = groupGlyphField(grouping, group.key);
  if (first === undefined || field === undefined) return undefined;
  const facts = rowFacts(first);
  if (field === "type") return <KindGlyph facts={facts} />;
  if (field === "priority") {
    return (
      <PriorityBars
        label={`Priority: ${facts.priority.label}`}
        rank={{ priority: facts.priority.value }}
      />
    );
  }
  return facts.kind === "ask" ? (
    <PriorityBars
      label={`Urgency: ${facts.urgency.label}`}
      rank={{ urgency: facts.urgency.value }}
    />
  ) : undefined;
}

/** A group's header with its glyph (LR7): on the reader's own list, "Needs you" names itself
 *  and carries the mark in place of the count (INB-56). */
function InboxGroupHeader({
  group,
  grouping,
  own,
  open,
  onOpenChange,
}: {
  group: InboxGroup;
  grouping: InboxGrouping;
  own: boolean;
  open: boolean;
  onOpenChange: () => void;
}): ReactNode {
  const mark = own && group.key === NEEDS_YOU_GROUP_KEY;
  return (
    <GroupHeader
      count={mark ? undefined : group.rows.length}
      glyph={groupGlyph(grouping, group)}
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
  const marked = cursor.marked.has(facts.id);
  return (
    <>
      {reads}
      <InboxRowView
        aria-current={open ? "true" : undefined}
        highlighted={cursor.highlighted === facts.id}
        data-inbox-row={facts.id}
        data-record-id={facts.id}
        data-selected={marked ? "" : undefined}
        facts={facts}
        now={now}
        onPointerMove={() => {
          if (cursor.highlighted !== facts.id) cursor.onHighlight(facts.id);
        }}
        // Plain: the row is a button.
        owner={owner === undefined ? undefined : <OwnerRef owner={owner} plain />}
        preview={preview}
        render={<button onClick={() => cursor.onOpen(facts.id)} type="button" />}
        // The box sits beside the row's button, so its click marks the row and opens nothing.
        select={
          <RowSelectBox
            checked={marked}
            onCheckedChange={(on) => cursor.onMark(facts.id, on)}
            rowTitle={title}
          />
        }
        selecting={cursor.selecting}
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
  pages,
  onShowMore,
}: {
  list: InboxList;
  grouping: InboxGrouping;
  cursor: ListCursor;
  /** How many pages each group draws, by its key; a group starts on its first. */
  pages: ReadonlyMap<string, number>;
  onShowMore: (key: string) => void;
}): ReactNode {
  const now = new Date(list.now);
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
            grouping={grouping}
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
      more:
        held === 0
          ? undefined
          : {
              count: nextPageSize(held),
              within: group.label,
              onShowMore: () => onShowMore(group.key),
            },
    };
  });
  return <List groups={groups} label="Inbox" onShowMore={onShowMore} />;
}
