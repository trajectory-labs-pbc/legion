import { GroupHeader } from "@legion/ui/blocks/group-header";
import { Collapsible, CollapsibleContent } from "@legion/ui/components/collapsible";
import type { ReactNode } from "react";

import {
  groupShowsUrgency,
  type InboxGroup,
  type InboxGrouping,
  type InboxList,
  NEEDS_YOU_GROUP_KEY,
} from "@/data/inbox/list";
import { type InboxRowFacts, rowFacts } from "@/data/inbox/row";
import { usePlainRowText } from "@/data/inbox/row-words";
import { NeedsYouMark } from "@/parts/needs-you";
import { InboxRowView } from "./row";

/** Where the list's pointer and keys stand: the highlighted row, the open one, and the folds. */
export interface ListCursor {
  highlighted: string | undefined;
  open: string | undefined;
  onHighlight: (id: string) => void;
  onOpen: (id: string) => void;
  folded: ReadonlySet<string>;
  onFold: (key: string, folded: boolean) => void;
}

/** A group's header: on the reader's own list, "Needs you" is the mark alone (R3). */
function InboxGroupHeader({ group, own }: { group: InboxGroup; own: boolean }): ReactNode {
  if (group.label === undefined) return null;
  if (own && group.key === NEEDS_YOU_GROUP_KEY) {
    return <GroupHeader title={<NeedsYouMark count={group.rows.length} />} />;
  }
  return <GroupHeader count={group.rows.length} title={group.label} />;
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
  const { owner, title, preview, reads } = usePlainRowText(row);
  const open = cursor.open === facts.id;
  return (
    <>
      {reads}
      <InboxRowView
        aria-current={open ? "true" : undefined}
        data-highlighted={cursor.highlighted === facts.id ? "" : undefined}
        data-inbox-row={facts.id}
        data-selected={open ? "" : undefined}
        facts={facts}
        now={now}
        onPointerMove={() => {
          if (cursor.highlighted !== facts.id) cursor.onHighlight(facts.id);
        }}
        owner={owner}
        preview={preview}
        render={<button onClick={() => cursor.onOpen(facts.id)} type="button" />}
        title={title}
        urgencyShown={urgencyShown}
      />
    </>
  );
}

/** The list's groups, each under its 36 px sticky header, which folds it; Later starts folded. */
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
  return list.groups.map((group) => {
    const urgencyShown = !groupShowsUrgency(grouping, group.key);
    return (
      <Collapsible
        key={group.key}
        onOpenChange={(open) => cursor.onFold(group.key, !open)}
        open={!cursor.folded.has(group.key)}
      >
        <InboxGroupHeader group={group} own={list.own} />
        <CollapsibleContent>
          {group.rows.map((row) => {
            const facts = rowFacts(row);
            return (
              <PlainInboxRow
                cursor={cursor}
                facts={facts}
                key={facts.id}
                now={now}
                row={row}
                urgencyShown={urgencyShown}
              />
            );
          })}
        </CollapsibleContent>
      </Collapsible>
    );
  });
}
