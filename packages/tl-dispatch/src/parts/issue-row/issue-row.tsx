import { ListRow } from "@legion/ui/blocks/list-row";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import type { IssueHolder } from "@/data/issues/fields";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { StatusGlyph } from "@/parts/status";
import { HolderMark } from "./holder-mark";

/** What each issue's row shows, whichever list holds it. */
export interface IssueRowFacts {
  readonly key: string;
  readonly title: string;
  readonly status: string;
  readonly holder: IssueHolder | undefined;
  readonly activeAt: Date;
}

/** One issue as one line (LR1, LR2): its status, its key and its title, then what its list adds
 *  (`facts`, whose links take `relative`), who holds it and when it last moved. The whole row opens the issue. */
export function IssueRow({
  issue,
  facts,
  now,
}: {
  issue: IssueRowFacts;
  facts?: ReactNode;
  now: Date;
}): ReactNode {
  const { holder } = issue;
  return (
    <ListRow
      aside={
        <>
          {facts}
          {/* The place stays, so the times line up down the list. */}
          {holder === undefined ? (
            <span aria-hidden className="size-6 shrink-0" />
          ) : (
            <HolderMark holder={holder} label={`Held by ${holder.name}`} />
          )}
          <span className="w-8 text-right">
            <Time now={now} value={issue.activeAt} />
          </span>
        </>
      }
      className="rounded-md hover:bg-secondary"
      leading={<StatusGlyph status={issue.status} />}
      render={<PageLink page={routes.issue.issue} params={{ key: issue.key }} />}
      title={
        <>
          <span className="mr-2 text-muted-foreground tabular-nums">{issue.key}</span>
          {issue.title}
        </>
      }
    />
  );
}
