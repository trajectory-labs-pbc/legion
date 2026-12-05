import type { ReactNode } from "react";
import { IssuesIcon } from "@/commands/icons";
import { useIssuesSource } from "@/data/issues/list";
import { NotFound } from "@/features/not-found";
import { Flagged } from "@/parts/flags";
import { ListPageView, useListPage, useListRoute } from "@/parts/list-page";
import { ISSUES } from "./list";

const NOT_FOUND = (
  <div className="p-6">
    <NotFound />
  </div>
);

// Inside the flag, so a browser with the flag off reads no issue.
function IssuesList(): ReactNode {
  const route = useListRoute(ISSUES);
  const source = useIssuesSource({ byPins: route.chosen("pinned").length > 0 });
  return <ListPageView icon={<IssuesIcon />} page={useListPage(ISSUES, route, source)} />;
}

export function IssuesPage(): ReactNode {
  return (
    <Flagged fallback={NOT_FOUND} flag="new-issues">
      <IssuesList />
    </Flagged>
  );
}
