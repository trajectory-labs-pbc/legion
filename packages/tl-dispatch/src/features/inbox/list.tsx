import { GroupHeader } from "@legion/ui/blocks/group-header";
import type { MouseEvent, ReactNode } from "react";

import { useInboxFolds } from "@/data/inbox/folds";
import {
  groupShowsUrgency,
  INBOX_PAGE,
  type InboxGroup,
  type InboxGrouping,
  type InboxList,
  NEEDS_YOU_GROUP_KEY,
} from "@/data/inbox/list";
import { type InboxRowFacts, rowFacts } from "@/data/inbox/row";
import { usePlainRowText } from "@/data/inbox/row-words";
import { type InboxListRow, type ReadingPaneSelection, rowMark } from "@/data/inbox/selection";
import {
  List,
  type ListBands,
  type ListGroup,
  type ListPane,
  ROW_FOCUS,
  ShowMore,
  useListBands,
} from "@/parts/list";
import { NEEDS_YOU, NeedsYouMark } from "@/parts/needs-you";
import { InboxRowView } from "./row";

/** Whether a group is the reader's own "Needs you", which shows the mark beside its name (R3). */
const isNeedsYou = (group: InboxGroup, own: boolean) => own && group.key === NEEDS_YOU_GROUP_KEY;

/** A group's name; the reader's own first group is "Needs you", the mark's name. */
const groupName = (group: InboxGroup, own: boolean) =>
  isNeedsYou(group, own) ? NEEDS_YOU : group.label;

/** A group's header; "Needs you" shows the mark for its count, and the mark's label names it. */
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
  const mark = isNeedsYou(group, own);
  return (
    <GroupHeader
      count={mark ? undefined : group.rows.length}
      onOpenChange={onOpenChange}
      open={open}
      title={
        mark ? (
          <>
            <span aria-hidden="true">{NEEDS_YOU}</span>
            <NeedsYouMark className="ml-2" count={group.rows.length} />
          </>
        ) : (
          group.label
        )
      }
    />
  );
}

/** How the list opens the row the reading pane shows, beside the list or in its place. */
type RowSelection = Pick<ReadingPaneSelection, "selectedId" | "open">;

/** What inside a row is a control of its own, and the row's content, which selects it. */
const ROW_CONTROLS = "a, button, input, label, select, textarea";

/** A row, its stored markdown read as plain words. A click opens it: in the pane from 1024 px,
 *  in the list's place below. */
function PlainInboxRow({
  row,
  facts,
  now,
  urgencyShown,
  selection,
}: {
  row: InboxGroup["rows"][number];
  facts: InboxRowFacts;
  now: Date;
  urgencyShown: boolean;
  selection: RowSelection;
}): ReactNode {
  const { owner, title, preview, reads } = usePlainRowText(row);
  const selected = selection.selectedId === facts.id;
  return (
    <>
      {reads}
      <InboxRowView
        data-current={selected ? "" : undefined}
        // The whole row selects, its avatar and bars too; a control inside it keeps its click
        // (INB-47). The row's own button is how the keyboard reaches it.
        onClick={(event: MouseEvent) => {
          const control =
            event.target instanceof Element ? event.target.closest(ROW_CONTROLS) : null;
          if (control === null || control.matches(ROW_FOCUS)) selection.open(facts.id);
        }}
        facts={facts}
        now={now}
        owner={owner}
        preview={preview}
        render={
          <button
            {...rowMark(facts.id)}
            aria-current={selected ? "true" : undefined}
            type="button"
          />
        }
        title={title}
        urgencyShown={urgencyShown}
      />
    </>
  );
}

/**
 * The list's groups as drawn: the kept folds, where Later starts folded, and the pages each group
 * shows, 50 rows a page, as upstream's do. A folded group draws only its asks whose snooze write
 * is out (INB-62).
 */
export function useInboxBands(
  list: InboxList | undefined,
  grouping: InboxGrouping,
  snoozing: ReadonlySet<string>
): ListBands<InboxListRow> {
  const folds = useInboxFolds(grouping);
  return useListBands(list?.groups ?? [], {
    folds,
    keepWhenFolded: (row) => row.kind === "ask" && snoozing.has(row.ask.id),
    page: INBOX_PAGE,
  });
}

/** The list's groups, each under its 36 px sticky header, which folds it, and its Show more. */
export function InboxGroups({
  list,
  grouping,
  bands: { bands, toggleFold, showMore },
  selection,
  pane,
}: {
  list: InboxList;
  grouping: InboxGrouping;
  bands: ListBands<InboxListRow>;
  selection: RowSelection;
  /** Beside the reading pane, what the list's keys move and open. */
  pane?: ListPane;
}): ReactNode {
  const now = new Date(list.now);
  const groups = bands.map(({ group, open, drawn, more }): ListGroup => {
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
          node: (
            <PlainInboxRow
              facts={facts}
              now={now}
              row={row}
              selection={selection}
              urgencyShown={urgencyShown}
            />
          ),
        };
      }),
      end:
        more === 0 ? undefined : (
          <ShowMore
            groupName={group.label === undefined ? undefined : groupName(group, list.own)}
            more={more}
            onShowMore={() => showMore(group.key)}
          />
        ),
    };
  });
  return <List context="inbox" groups={groups} label="Inbox" onShowMore={showMore} pane={pane} />;
}
