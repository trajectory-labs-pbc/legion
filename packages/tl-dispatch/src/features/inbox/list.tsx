import { GroupHeader } from "@legion/ui/blocks/group-header";
import { Button } from "@legion/ui/components/button";
import { type ReactNode, useState } from "react";

import { useInboxFolds } from "@/data/inbox/folds";
import {
  groupShowsUrgency,
  type InboxGroup,
  type InboxGrouping,
  type InboxList,
  NEEDS_YOU_GROUP_KEY,
  nextPageSize,
  pageOfRows,
} from "@/data/inbox/list";
import { type InboxRowFacts, rowFacts } from "@/data/inbox/row";
import { usePlainRowText } from "@/data/inbox/row-words";
import { List, type ListGroup } from "@/parts/list";
import { NeedsYouMark } from "@/parts/needs-you";
import { InboxRowView } from "./row";

/** A group's header: on the reader's own list, "Needs you" is the mark alone (R3). */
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
  const fold = { open, onOpenChange };
  if (own && group.key === NEEDS_YOU_GROUP_KEY) {
    return <GroupHeader title={<NeedsYouMark count={group.rows.length} />} {...fold} />;
  }
  return <GroupHeader count={group.rows.length} title={group.label} {...fold} />;
}

/** A row, its stored markdown read as plain words. */
function PlainInboxRow({
  row,
  facts,
  now,
  urgencyShown,
}: {
  row: InboxGroup["rows"][number];
  facts: InboxRowFacts;
  now: Date;
  urgencyShown: boolean;
}): ReactNode {
  const { owner, title, preview, reads } = usePlainRowText(row);
  return (
    <>
      {reads}
      <InboxRowView
        facts={facts}
        now={now}
        owner={owner}
        preview={preview}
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
}: {
  list: InboxList;
  grouping: InboxGrouping;
}): ReactNode {
  const now = new Date(list.now);
  const [folded, toggleFold] = useInboxFolds(grouping);
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));
  const groups = list.groups.map((group): ListGroup => {
    const open = !folded.has(group.key) || group.label === undefined;
    const { drawn, held } = pageOfRows(open ? group.rows : [], pages.get(group.key) ?? 1);
    const urgencyShown = !groupShowsUrgency(grouping, group.key);
    return {
      key: group.key,
      header:
        group.label === undefined ? undefined : (
          <InboxGroupHeader
            group={group}
            onOpenChange={() => toggleFold(group.key)}
            open={open}
            own={list.own}
          />
        ),
      rows: drawn.map((row) => {
        const facts = rowFacts(row);
        return {
          key: facts.id,
          node: <PlainInboxRow facts={facts} now={now} row={row} urgencyShown={urgencyShown} />,
        };
      }),
      end:
        held === 0 ? undefined : (
          <Button
            className="w-full justify-start rounded-none text-muted-foreground"
            onClick={() => showMore(group.key)}
            size="lg"
            variant="ghost"
          >
            Show {nextPageSize(held)} more
            {group.label === undefined ? "" : ` in ${group.label}`}
          </Button>
        ),
      more: held > 0,
    };
  });
  return <List groups={groups} label="Inbox" onShowMore={showMore} />;
}
