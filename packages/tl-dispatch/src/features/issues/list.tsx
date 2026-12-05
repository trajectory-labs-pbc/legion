import { GroupHeader } from "@legion/ui/blocks/group-header";
import { type ReactNode, useCallback, useState } from "react";

import type { IssueSummary } from "@/data/issues/fields";
import {
  type BandGroup,
  type Folds,
  List,
  type ListBands,
  type ListGroup,
  useListBands,
} from "@/parts/list";
import type { IssuesGrouping } from "./address";
import { hiddenBy, IssueRow } from "./row";

/** The folded groups, for the page's life. */
function useFolds(): Folds {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback(
    (key: string) =>
      setFolded((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    []
  );
  return [folded, toggle];
}

/** The groups as drawn: each open group's pages of 50 rows, and no row of a folded one. */
export function useIssueBands(groups: readonly BandGroup<IssueSummary>[]): ListBands<IssueSummary> {
  return useListBands(groups, { folds: useFolds() });
}

/**
 * The list's groups, each under its sticky header (LR7, without its `+`), which names the group,
 * counts its rows and folds it; each group's Show more draws its next 50 rows.
 */
export function IssueGroups({
  bands: { bands, toggleFold, showMore },
  grouping,
  now,
  projectName,
}: {
  bands: ListBands<IssueSummary>;
  grouping: IssuesGrouping;
  now: number;
  projectName: (key: string) => string;
}): ReactNode {
  const hidden = hiddenBy(grouping);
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
      rows: drawn.map((issue) => ({
        key: issue.key,
        node: <IssueRow hidden={hidden} issue={issue} now={now} projectName={projectName} />,
      })),
      more,
      name: group.label,
    })
  );
  return <List context="issues" groups={groups} highlight label="Issues" onShowMore={showMore} />;
}
