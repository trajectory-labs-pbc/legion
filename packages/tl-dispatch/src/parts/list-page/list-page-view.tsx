import { GroupHeader } from "@legion/ui/blocks/group-header";
import { EmptyState } from "@legion/ui/blocks/states";
import type { ComponentType, ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";
import { ReadFailure } from "@/data/read-failure";
import { Redirect } from "@/navigation/page-link";
import { List, type ListBands, ListBoundary, type ListGroup } from "@/parts/list";
import { ViewHeader } from "@/parts/view-header";
import type { ListKeys, ListWords } from "./definition";
import { ListSkeleton } from "./list-skeleton";
import { UnknownValues } from "./unknown-values";
import type { ListPage } from "./use-list-page";

function ListEmpty({
  words: { empty, noMatch },
  view,
  filtered,
  icon,
}: {
  words: ListWords;
  view: string;
  filtered: boolean;
  icon: ReactNode;
}): ReactNode {
  return filtered ? (
    <EmptyState
      action={<CommandButton commandId="list-bar.clear-filters" size="sm" />}
      description={noMatch.description}
      icon={icon}
      title={noMatch.title}
    />
  ) : (
    <EmptyState description={empty.description(view)} icon={icon} title={empty.title} />
  );
}

function ListGroups<Row, Scope>({
  label,
  rowKey,
  RowView,
  bands: { bands, toggleFold, showMore },
  scope,
}: {
  label: string;
  rowKey: (row: Row) => string;
  RowView: ComponentType<{ row: Row; scope: Scope }>;
  bands: ListBands<Row>;
  scope: Scope;
}): ReactNode {
  const groups = bands.map(
    ({ group, open, drawn, more }): ListGroup => ({
      key: group.key,
      header:
        group.label === undefined ? undefined : (
          <GroupHeader
            count={group.rows.length}
            glyph={group.glyph}
            onOpenChange={() => toggleFold(group.key)}
            open={open}
            title={group.label}
          />
        ),
      rows: drawn.map((row) => ({
        key: rowKey(row),
        node: <RowView row={row} scope={scope} />,
      })),
      more,
      name: group.label,
    })
  );
  return <List context="list" groups={groups} highlight label={label} onShowMore={showMore} />;
}

export function ListPageView<Row, Context, Keys extends ListKeys>({
  page,
  icon,
}: {
  page: ListPage<Row, Context, Keys>;
  icon: ReactNode;
}): ReactNode {
  const { list, shown } = page;
  if (page.redirect !== undefined) return <Redirect page={list.route} search={page.redirect} />;
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader controls={page.bar.controls} count={shown?.rows.length} title={page.title} />
      {page.bar.chips}
      {page.unknown.length === 0 ? null : (
        <UnknownValues reset={page.viewSearch} route={list.route} values={page.unknown} />
      )}
      {page.refreshFault === undefined ? null : (
        <div className="px-3 pt-3">
          <ReadFailure fault={page.refreshFault} noun={list.words.noun} />
        </div>
      )}
      <div className="min-h-0 flex-1 scroll-pt-list-row-1 overflow-y-auto">
        <ListBoundary
          empty={
            shown !== undefined && shown.rows.length === 0 ? (
              <ListEmpty
                filtered={page.filtered}
                icon={icon}
                view={page.title}
                words={list.words}
              />
            ) : null
          }
          failure={{ description: list.words.failed, noun: list.words.noun }}
          read={page.read}
          skeleton={<ListSkeleton label={list.words.loading} />}
        >
          {shown === undefined ? null : (
            <ListGroups
              bands={page.bands}
              label={list.words.title}
              RowView={list.RowView}
              rowKey={list.rowKey}
              scope={shown.scope}
            />
          )}
        </ListBoundary>
      </div>
    </section>
  );
}
