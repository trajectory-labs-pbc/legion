import { GroupHeader } from "@legion/ui/blocks/group-header";
import { EmptyState } from "@legion/ui/blocks/states";
import { Alert, AlertAction, AlertTitle } from "@legion/ui/ui/alert";
import { Button } from "@legion/ui/ui/button";
import type { ComponentType, ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";
import { ReadFailure } from "@/data/read-failure";
import { PageLink, Redirect } from "@/navigation/page-link";
import type { PageSearchInput, RoutePath } from "@/navigation/page-route";
import { List, type ListBands, ListBoundary, type ListGroup } from "@/parts/list";
import { ViewHeader } from "@/parts/view-header";
import type { ListKeys, ListWords } from "./definition";
import { ListSkeleton } from "./list-skeleton";
import type { ListPage } from "./use-list-page";

function ListEmpty({
  page: { list, title, filtered },
  icon,
}: {
  page: { list: { words: ListWords }; title: string; filtered: boolean };
  icon: ReactNode;
}): ReactNode {
  const { empty, noMatch } = list.words;
  return filtered ? (
    <EmptyState
      action={<CommandButton commandId="list-bar.clear-filters" size="sm" />}
      description={noMatch.description}
      icon={icon}
      title={noMatch.title}
    />
  ) : (
    <EmptyState description={empty.description(title)} icon={icon} title={empty.title} />
  );
}

function UnknownValues<Search extends string>({
  page: { list, unknown, viewSearch },
}: {
  page: {
    list: { route: RoutePath<string, Search> };
    unknown: readonly string[];
    viewSearch: PageSearchInput<Search>;
  };
}): ReactNode {
  return (
    <div className="px-3 pt-3">
      {/* A neutral notice: the attention colour is the needs-you mark's alone. */}
      <Alert size="compact">
        <AlertTitle>{`This address names ${unknown.join(", ")}, which Dispatch does not know.`}</AlertTitle>
        <AlertAction>
          <Button
            render={<PageLink page={list.route} replace search={viewSearch} />}
            size="sm"
            variant="outline"
          >
            Reset view
          </Button>
        </AlertAction>
      </Alert>
    </div>
  );
}

function ListGroups<Row, Scope>({
  page: {
    list,
    bands: { bands, toggleFold, showMore },
  },
  scope,
}: {
  page: {
    list: {
      rowKey: (row: Row) => string;
      RowView: ComponentType<{ row: Row; scope: Scope }>;
      words: ListWords;
    };
    bands: ListBands<Row>;
  };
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
        key: list.rowKey(row),
        node: <list.RowView row={row} scope={scope} />,
      })),
      more,
      name: group.label,
    })
  );
  return (
    <List context="list" groups={groups} highlight label={list.words.title} onShowMore={showMore} />
  );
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
      {page.unknown.length === 0 ? null : <UnknownValues page={page} />}
      {page.refreshFault === undefined ? null : (
        <div className="px-3 pt-3">
          <ReadFailure fault={page.refreshFault} noun={list.words.noun} />
        </div>
      )}
      <div className="min-h-0 flex-1 scroll-pt-list-row-1 overflow-y-auto">
        <ListBoundary
          empty={
            shown !== undefined && shown.rows.length === 0 ? (
              <ListEmpty icon={icon} page={page} />
            ) : null
          }
          failure={{ description: list.words.failed, noun: list.words.noun }}
          read={page.read}
          skeleton={<ListSkeleton label={list.words.loading} />}
        >
          {shown === undefined ? null : <ListGroups page={page} scope={shown.scope} />}
        </ListBoundary>
      </div>
    </section>
  );
}
