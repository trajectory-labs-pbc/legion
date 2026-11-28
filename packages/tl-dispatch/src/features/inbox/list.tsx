import { GroupHeader } from "@legion/ui/blocks/group-header";
import { Collapsible, CollapsibleContent } from "@legion/ui/components/collapsible";
import type { ReactNode } from "react";

import {
  foldedAtFirst,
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

/** A group's header: on the reader's own list, "Needs you" is the mark alone (R3). */
function InboxGroupHeader({ group, own }: { group: InboxGroup; own: boolean }): ReactNode {
  if (group.label === undefined) return null;
  if (own && group.key === NEEDS_YOU_GROUP_KEY) {
    return <GroupHeader title={<NeedsYouMark count={group.rows.length} />} />;
  }
  return <GroupHeader count={group.rows.length} title={group.label} />;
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

/** The list's groups, each under its 36 px sticky header, which folds it; Later starts folded. */
export function InboxGroups({
  list,
  grouping,
}: {
  list: InboxList;
  grouping: InboxGrouping;
}): ReactNode {
  const now = new Date(list.now);
  return list.groups.map((group) => {
    const urgencyShown = !groupShowsUrgency(grouping, group.key);
    return (
      <Collapsible defaultOpen={!foldedAtFirst(group.key)} key={group.key}>
        <InboxGroupHeader group={group} own={list.own} />
        <CollapsibleContent>
          {group.rows.map((row) => {
            const facts = rowFacts(row);
            return (
              <PlainInboxRow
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
