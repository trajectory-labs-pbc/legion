import type { ReactNode } from "react";
import { IssuesIcon } from "@/commands/icons";
import { NotFound } from "@/features/not-found";
import { Flagged } from "@/parts/flags";
import { ListPageView, useListPage } from "@/parts/list-page";
import { ISSUES } from "./list";

const NOT_FOUND = (
  <div className="p-6">
    <NotFound />
  </div>
);

// Inside the flag, so a browser with the flag off reads no issue.
function IssuesList(): ReactNode {
  return <ListPageView icon={<IssuesIcon />} page={useListPage(ISSUES)} />;
}

export function IssuesPage(): ReactNode {
  return (
    <Flagged fallback={NOT_FOUND} flag="new-issues">
      <IssuesList />
    </Flagged>
  );
}
