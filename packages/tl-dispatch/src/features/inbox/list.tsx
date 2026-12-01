import { GroupHeader } from "@legion/ui/blocks/group-header";
import { Button } from "@legion/ui/components/button";
import { type MouseEvent, type ReactNode, useState } from "react";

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
import { type DrawnGroup, type ReadingPaneSelection, rowMark } from "@/data/inbox/selection";
import { List, type ListGroup, type ListPane } from "@/parts/list";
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

/** How the list selects the row the reading pane shows; there is none while no pane shows. */
type RowSelection = Pick<ReadingPaneSelection, "selectedId" | "select">;

/** What inside a row is a control of its own, and the row's content, which selects it. */
const ROW_CONTROLS = "a, button, input, label, select, textarea";
const ROW_CONTENT = '[data-slot="list-row-content"]';

/** A row, its stored markdown read as plain words. Beside the pane, a click selects it. */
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
  selection: RowSelection | undefined;
}): ReactNode {
  const { owner, title, preview, reads } = usePlainRowText(row);
  const selected = selection !== undefined && selection.selectedId === facts.id;
  return (
    <>
      {reads}
      <InboxRowView
        {...rowMark(facts.id)}
        data-current={selected ? "" : undefined}
        // The whole row selects, its avatar and bars too; a control inside it keeps its click
        // (INB-47). The row's own button is how the keyboard reaches it.
        onClick={
          selection === undefined
            ? undefined
            : (event: MouseEvent) => {
                const control =
                  event.target instanceof Element ? event.target.closest(ROW_CONTROLS) : null;
                if (control === null || control.matches(ROW_CONTENT)) selection.select(facts.id);
              }
        }
        facts={facts}
        now={now}
        owner={owner}
        preview={preview}
        // Without the pane the row is no button, but `j` and `k` still move the focus to it.
        render={
          selection === undefined ? (
            <div tabIndex={-1} />
          ) : (
            <button aria-current={selected ? "true" : undefined} type="button" />
          )
        }
        title={title}
        urgencyShown={urgencyShown}
      />
    </>
  );
}

/** A group as the list draws it, past its fold and its paging. */
interface InboxBand extends DrawnGroup {
  group: InboxGroup;
  /** Whether the group's rows show; a folded group still draws a row whose snooze is out. */
  open: boolean;
  /** The rows Show more holds back. */
  held: number;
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
) {
  const [folded, toggleFold] = useInboxFolds(grouping);
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));
  const bands = (list?.groups ?? []).map((group): InboxBand => {
    const open = !folded.has(group.key) || group.label === undefined;
    const { drawn, held } = open
      ? pageOfRows(group.rows, pages.get(group.key) ?? 1)
      : {
          drawn: group.rows.filter((row) => row.kind === "ask" && snoozing.has(row.ask.id)),
          held: 0,
        };
    return { group, open, drawn, held };
  });
  /** Opens a group the reader folded, for a link into it. */
  const openFoldedBand = (key: string) => {
    if (folded.has(key)) toggleFold(key);
  };
  return { bands, toggleFold, showMore, openFoldedBand };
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
  bands: ReturnType<typeof useInboxBands>;
  selection: RowSelection | undefined;
  /** Beside the reading pane, what the list's keys move and open. */
  pane?: ListPane;
}): ReactNode {
  const now = new Date(list.now);
  const groups = bands.map(({ group, open, drawn, held }): ListGroup => {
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
        held === 0 ? undefined : (
          <Button
            className="w-full justify-start rounded-none px-3 text-muted-foreground"
            onClick={() => showMore(group.key)}
            size="lg"
            variant="ghost"
          >
            Show {nextPageSize(held)} more
            {group.label === undefined ? "" : ` in ${groupName(group, list.own)}`}
          </Button>
        ),
    };
  });
  return <List groups={groups} label="Inbox" onShowMore={showMore} pane={pane} />;
}
